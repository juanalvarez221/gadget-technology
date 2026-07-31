-- Fix ETL: uuid has no max(); pick any non-null product_id per group.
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

  WITH event_agg AS (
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
