-- Product engagement analytics + daily ETL aggregates.
-- Pattern: append-only events (bronze) → daily rollups (gold). Additive only.

CREATE TYPE public.analytics_event_kind AS ENUM (
  'product_view',
  'product_dwell',
  'catalog_impression',
  'add_to_cart',
  'checkout_start',
  'checkout_complete',
  'recommendation_impression',
  'recommendation_click'
);

-- ---------------------------------------------------------------------------
-- Bronze: raw events (PII-light; visitor is hashed client-side or server-side)
-- ---------------------------------------------------------------------------
CREATE TABLE public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  kind public.analytics_event_kind NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_slug text,
  session_key text NOT NULL,
  visitor_key text,
  path text,
  referrer_host text,
  dwell_ms integer CHECK (dwell_ms IS NULL OR (dwell_ms >= 0 AND dwell_ms <= 3600000)),
  quantity integer CHECK (quantity IS NULL OR quantity > 0),
  props jsonb NOT NULL DEFAULT '{}'::jsonb,
  ingested_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX analytics_events_occurred_at_idx
  ON public.analytics_events (occurred_at DESC);
CREATE INDEX analytics_events_kind_occurred_idx
  ON public.analytics_events (kind, occurred_at DESC);
CREATE INDEX analytics_events_product_occurred_idx
  ON public.analytics_events (product_id, occurred_at DESC)
  WHERE product_id IS NOT NULL;
CREATE INDEX analytics_events_slug_occurred_idx
  ON public.analytics_events (product_slug, occurred_at DESC)
  WHERE product_slug IS NOT NULL;
CREATE INDEX analytics_events_session_occurred_idx
  ON public.analytics_events (session_key, occurred_at DESC);

-- ---------------------------------------------------------------------------
-- Gold: daily product engagement
-- ---------------------------------------------------------------------------
CREATE TABLE public.product_engagement_daily (
  day date NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  views integer NOT NULL DEFAULT 0 CHECK (views >= 0),
  unique_sessions integer NOT NULL DEFAULT 0 CHECK (unique_sessions >= 0),
  total_dwell_ms bigint NOT NULL DEFAULT 0 CHECK (total_dwell_ms >= 0),
  avg_dwell_ms integer NOT NULL DEFAULT 0 CHECK (avg_dwell_ms >= 0),
  add_to_carts integer NOT NULL DEFAULT 0 CHECK (add_to_carts >= 0),
  checkout_starts integer NOT NULL DEFAULT 0 CHECK (checkout_starts >= 0),
  units_sold integer NOT NULL DEFAULT 0 CHECK (units_sold >= 0),
  revenue_cop bigint NOT NULL DEFAULT 0 CHECK (revenue_cop >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, product_slug)
);

CREATE INDEX product_engagement_daily_day_views_idx
  ON public.product_engagement_daily (day DESC, views DESC);
CREATE INDEX product_engagement_daily_product_day_idx
  ON public.product_engagement_daily (product_id, day DESC)
  WHERE product_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Gold: site-level daily funnel
-- ---------------------------------------------------------------------------
CREATE TABLE public.site_funnel_daily (
  day date PRIMARY KEY,
  product_views integer NOT NULL DEFAULT 0,
  unique_visitors integer NOT NULL DEFAULT 0,
  unique_sessions integer NOT NULL DEFAULT 0,
  add_to_carts integer NOT NULL DEFAULT 0,
  checkout_starts integer NOT NULL DEFAULT 0,
  checkout_completes integer NOT NULL DEFAULT 0,
  orders_paid integer NOT NULL DEFAULT 0,
  revenue_cop bigint NOT NULL DEFAULT 0,
  avg_dwell_ms integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Watermark for incremental ETL
CREATE TABLE public.etl_watermarks (
  job text PRIMARY KEY,
  cursor_at timestamptz NOT NULL DEFAULT '1970-01-01'::timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.etl_watermarks (job, cursor_at)
VALUES ('analytics_daily', '1970-01-01'::timestamptz)
ON CONFLICT (job) DO NOTHING;

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_engagement_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_funnel_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.etl_watermarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY product_engagement_daily_staff_read ON public.product_engagement_daily
  FOR SELECT TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager','support','viewer']::public.app_role[]));

CREATE POLICY site_funnel_daily_staff_read ON public.site_funnel_daily
  FOR SELECT TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager','support','viewer']::public.app_role[]));

CREATE POLICY analytics_events_admin_read ON public.analytics_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.analytics_events TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_engagement_daily TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_funnel_daily TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.etl_watermarks TO service_role;
GRANT SELECT ON public.product_engagement_daily TO authenticated;
GRANT SELECT ON public.site_funnel_daily TO authenticated;
GRANT SELECT ON public.analytics_events TO authenticated;

-- ---------------------------------------------------------------------------
-- Ingest helper (called from the app via pg, not an HTTP RPC gateway)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ingest_analytics_events(p_events jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted integer := 0;
  item jsonb;
  kind_text text;
  kind_val public.analytics_event_kind;
BEGIN
  IF p_events IS NULL OR jsonb_typeof(p_events) <> 'array' THEN
    RAISE EXCEPTION 'p_events must be a JSON array';
  END IF;

  IF jsonb_array_length(p_events) > 50 THEN
    RAISE EXCEPTION 'batch too large (max 50)';
  END IF;

  FOR item IN SELECT * FROM jsonb_array_elements(p_events)
  LOOP
    kind_text := item->>'kind';
    BEGIN
      kind_val := kind_text::public.analytics_event_kind;
    EXCEPTION WHEN others THEN
      CONTINUE;
    END;

    IF coalesce(item->>'session_key', '') = '' THEN
      CONTINUE;
    END IF;

    INSERT INTO public.analytics_events (
      occurred_at,
      kind,
      product_id,
      product_slug,
      session_key,
      visitor_key,
      path,
      referrer_host,
      dwell_ms,
      quantity,
      props
    )
    VALUES (
      coalesce((item->>'occurred_at')::timestamptz, now()),
      kind_val,
      nullif(item->>'product_id', '')::uuid,
      nullif(item->>'product_slug', ''),
      left(item->>'session_key', 128),
      nullif(left(coalesce(item->>'visitor_key', ''), 128), ''),
      nullif(left(coalesce(item->>'path', ''), 512), ''),
      nullif(left(coalesce(item->>'referrer_host', ''), 253), ''),
      CASE
        WHEN item ? 'dwell_ms' THEN least(greatest((item->>'dwell_ms')::integer, 0), 3600000)
        ELSE NULL
      END,
      CASE
        WHEN item ? 'quantity' THEN greatest((item->>'quantity')::integer, 1)
        ELSE NULL
      END,
      coalesce(item->'props', '{}'::jsonb)
    );
    inserted := inserted + 1;
  END LOOP;

  RETURN inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.ingest_analytics_events(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_analytics_events(jsonb) TO service_role;

-- ---------------------------------------------------------------------------
-- ETL: roll raw events (+ commerce) into daily gold tables
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_analytics_etl(p_lookback_hours integer DEFAULT 48)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lookback interval;
  day_from date;
  day_to date;
  products_upserted integer := 0;
  funnel_upserted integer := 0;
BEGIN
  IF p_lookback_hours IS NULL OR p_lookback_hours < 1 THEN
    p_lookback_hours := 48;
  END IF;
  lookback := make_interval(hours => p_lookback_hours);
  day_from := (now() - lookback)::date;
  day_to := (timezone('utc', now()))::date;

  WITH bounds AS (
    SELECT d::date AS day
    FROM generate_series(day_from, day_to, interval '1 day') AS d
  ),
  event_agg AS (
    SELECT
      (e.occurred_at AT TIME ZONE 'utc')::date AS day,
      coalesce(e.product_slug, p.slug, 'unknown') AS product_slug,
      (array_agg(e.product_id) FILTER (WHERE e.product_id IS NOT NULL))[1] AS product_id,
      count(*) FILTER (WHERE e.kind = 'product_view')::integer AS views,
      count(DISTINCT e.session_key) FILTER (WHERE e.kind IN ('product_view', 'product_dwell'))::integer AS unique_sessions,
      coalesce(sum(e.dwell_ms) FILTER (WHERE e.kind = 'product_dwell'), 0)::bigint AS total_dwell_ms,
      count(*) FILTER (WHERE e.kind = 'add_to_cart')::integer AS add_to_carts,
      count(*) FILTER (WHERE e.kind = 'checkout_start')::integer AS checkout_starts
    FROM public.analytics_events e
    LEFT JOIN public.products p ON p.id = e.product_id
    WHERE e.occurred_at >= day_from::timestamptz
      AND e.occurred_at < (day_to + 1)::timestamptz
      AND (
        e.product_slug IS NOT NULL
        OR e.product_id IS NOT NULL
        OR e.kind IN ('add_to_cart', 'checkout_start', 'product_view', 'product_dwell')
      )
    GROUP BY 1, 2
  ),
  sales_agg AS (
    SELECT
      (o.paid_at AT TIME ZONE 'utc')::date AS day,
      oi.product_slug,
      (array_agg(oi.product_id) FILTER (WHERE oi.product_id IS NOT NULL))[1] AS product_id,
      sum(oi.quantity)::integer AS units_sold,
      sum(oi.unit_price_cop::bigint * oi.quantity)::bigint AS revenue_cop
    FROM public.orders o
    JOIN public.order_items oi ON oi.order_id = o.id
    WHERE o.status IN ('paid', 'fulfilled', 'refunded')
      AND o.paid_at IS NOT NULL
      AND o.paid_at >= day_from::timestamptz
      AND o.paid_at < (day_to + 1)::timestamptz
    GROUP BY 1, 2
  ),
  merged AS (
    SELECT
      coalesce(e.day, s.day) AS day,
      coalesce(e.product_slug, s.product_slug) AS product_slug,
      coalesce(e.product_id, s.product_id) AS product_id,
      coalesce(e.views, 0) AS views,
      coalesce(e.unique_sessions, 0) AS unique_sessions,
      coalesce(e.total_dwell_ms, 0) AS total_dwell_ms,
      CASE
        WHEN coalesce(e.views, 0) > 0
          THEN (coalesce(e.total_dwell_ms, 0) / greatest(e.views, 1))::integer
        ELSE 0
      END AS avg_dwell_ms,
      coalesce(e.add_to_carts, 0) AS add_to_carts,
      coalesce(e.checkout_starts, 0) AS checkout_starts,
      coalesce(s.units_sold, 0) AS units_sold,
      coalesce(s.revenue_cop, 0) AS revenue_cop
    FROM event_agg e
    FULL OUTER JOIN sales_agg s
      ON s.day = e.day AND s.product_slug = e.product_slug
  ),
  upserted AS (
    INSERT INTO public.product_engagement_daily AS d (
      day, product_id, product_slug, views, unique_sessions, total_dwell_ms,
      avg_dwell_ms, add_to_carts, checkout_starts, units_sold, revenue_cop, updated_at
    )
    SELECT
      m.day, m.product_id, m.product_slug, m.views, m.unique_sessions, m.total_dwell_ms,
      m.avg_dwell_ms, m.add_to_carts, m.checkout_starts, m.units_sold, m.revenue_cop, now()
    FROM merged m
    WHERE m.product_slug IS NOT NULL AND m.product_slug <> 'unknown'
    ON CONFLICT (day, product_slug) DO UPDATE SET
      product_id = coalesce(EXCLUDED.product_id, d.product_id),
      views = EXCLUDED.views,
      unique_sessions = EXCLUDED.unique_sessions,
      total_dwell_ms = EXCLUDED.total_dwell_ms,
      avg_dwell_ms = EXCLUDED.avg_dwell_ms,
      add_to_carts = EXCLUDED.add_to_carts,
      checkout_starts = EXCLUDED.checkout_starts,
      units_sold = EXCLUDED.units_sold,
      revenue_cop = EXCLUDED.revenue_cop,
      updated_at = now()
    RETURNING 1
  )
  SELECT count(*) INTO products_upserted FROM upserted;

  WITH funnel AS (
    SELECT
      (e.occurred_at AT TIME ZONE 'utc')::date AS day,
      count(*) FILTER (WHERE e.kind = 'product_view')::integer AS product_views,
      count(DISTINCT e.visitor_key)::integer AS unique_visitors,
      count(DISTINCT e.session_key)::integer AS unique_sessions,
      count(*) FILTER (WHERE e.kind = 'add_to_cart')::integer AS add_to_carts,
      count(*) FILTER (WHERE e.kind = 'checkout_start')::integer AS checkout_starts,
      count(*) FILTER (WHERE e.kind = 'checkout_complete')::integer AS checkout_completes,
      coalesce(
        avg(e.dwell_ms) FILTER (WHERE e.kind = 'product_dwell' AND e.dwell_ms IS NOT NULL),
        0
      )::integer AS avg_dwell_ms
    FROM public.analytics_events e
    WHERE e.occurred_at >= day_from::timestamptz
      AND e.occurred_at < (day_to + 1)::timestamptz
    GROUP BY 1
  ),
  commerce AS (
    SELECT
      (o.paid_at AT TIME ZONE 'utc')::date AS day,
      count(*)::integer AS orders_paid,
      coalesce(sum(o.subtotal_cop), 0)::bigint AS revenue_cop
    FROM public.orders o
    WHERE o.status IN ('paid', 'fulfilled', 'refunded')
      AND o.paid_at IS NOT NULL
      AND o.paid_at >= day_from::timestamptz
      AND o.paid_at < (day_to + 1)::timestamptz
    GROUP BY 1
  ),
  upserted AS (
    INSERT INTO public.site_funnel_daily AS d (
      day, product_views, unique_visitors, unique_sessions, add_to_carts,
      checkout_starts, checkout_completes, orders_paid, revenue_cop, avg_dwell_ms, updated_at
    )
    SELECT
      coalesce(f.day, c.day),
      coalesce(f.product_views, 0),
      coalesce(f.unique_visitors, 0),
      coalesce(f.unique_sessions, 0),
      coalesce(f.add_to_carts, 0),
      coalesce(f.checkout_starts, 0),
      coalesce(f.checkout_completes, 0),
      coalesce(c.orders_paid, 0),
      coalesce(c.revenue_cop, 0),
      coalesce(f.avg_dwell_ms, 0),
      now()
    FROM funnel f
    FULL OUTER JOIN commerce c ON c.day = f.day
    ON CONFLICT (day) DO UPDATE SET
      product_views = EXCLUDED.product_views,
      unique_visitors = EXCLUDED.unique_visitors,
      unique_sessions = EXCLUDED.unique_sessions,
      add_to_carts = EXCLUDED.add_to_carts,
      checkout_starts = EXCLUDED.checkout_starts,
      checkout_completes = EXCLUDED.checkout_completes,
      orders_paid = EXCLUDED.orders_paid,
      revenue_cop = EXCLUDED.revenue_cop,
      avg_dwell_ms = EXCLUDED.avg_dwell_ms,
      updated_at = now()
    RETURNING 1
  )
  SELECT count(*) INTO funnel_upserted FROM upserted;

  UPDATE public.etl_watermarks
  SET cursor_at = now(), updated_at = now()
  WHERE job = 'analytics_daily';

  RETURN jsonb_build_object(
    'day_from', day_from,
    'day_to', day_to,
    'product_rows', products_upserted,
    'funnel_rows', funnel_upserted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_analytics_etl(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_analytics_etl(integer) TO service_role;

-- Purge raw analytics after retention (default 90d; cron passes env)
CREATE OR REPLACE FUNCTION public.purge_expired_analytics_events(p_retention_days integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted integer;
BEGIN
  IF p_retention_days IS NULL OR p_retention_days < 7 THEN
    RAISE EXCEPTION 'p_retention_days must be >= 7';
  END IF;

  WITH removed AS (
    DELETE FROM public.analytics_events
    WHERE occurred_at < now() - make_interval(days => p_retention_days)
    RETURNING 1
  )
  SELECT count(*) INTO deleted FROM removed;

  RETURN deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_analytics_events(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_analytics_events(integer) TO service_role;
