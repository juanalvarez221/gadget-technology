-- Row Level Security: enable on all public tables; deny by default
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_handoffs ENABLE ROW LEVEL SECURITY;

-- Public catalog reads
CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY products_public_read_active ON public.products
  FOR SELECT TO anon, authenticated
  USING (status = 'active');

CREATE POLICY product_images_public_read ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.status = 'active'
    )
  );

CREATE POLICY product_prices_public_read_current ON public.product_prices
  FOR SELECT TO anon, authenticated
  USING (
    valid_from <= now()
    AND (valid_to IS NULL OR valid_to > now())
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.status = 'active'
    )
  );

CREATE POLICY inventory_levels_public_read ON public.inventory_levels
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.status = 'active'
    )
  );

CREATE POLICY product_relations_public_read ON public.product_relations
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.status = 'active'
    )
  );

CREATE POLICY store_policies_public_read ON public.store_policies
  FOR SELECT TO anon, authenticated
  USING (true);

-- Profiles: own row only
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- Roles / audit: admin only
CREATE POLICY user_roles_admin_all ON public.user_roles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Orders: owner or admin
CREATE POLICY orders_select_own ON public.orders
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY order_items_select_own ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY payments_select_own ON public.payments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.user_id = auth.uid() OR public.is_admin())
    )
  );

-- Chat: authenticated owner only (opaque anon sessions use service role in app)
CREATE POLICY chat_sessions_select_own ON public.chat_sessions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY chat_messages_select_own ON public.chat_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = session_id
        AND (s.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY chat_state_select_own ON public.chat_state
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = session_id
        AND (s.user_id = auth.uid() OR public.is_admin())
    )
  );

-- Admin write on catalog
CREATE POLICY products_admin_write ON public.products
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

CREATE POLICY categories_admin_write ON public.categories
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

CREATE POLICY product_images_admin_write ON public.product_images
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

CREATE POLICY product_prices_admin_write ON public.product_prices
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

CREATE POLICY inventory_levels_admin_write ON public.inventory_levels
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

CREATE POLICY product_relations_admin_write ON public.product_relations
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

CREATE POLICY store_policies_admin_write ON public.store_policies
  FOR ALL TO authenticated
  USING (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]))
  WITH CHECK (public.has_app_role(ARRAY['admin','catalog_manager']::public.app_role[]));

-- Sensitive tables: no anon policies (deny). Service role bypasses RLS.
-- idempotency_keys, payment_events, inventory_reservations, ai_usage_events:
-- admin read only where useful
CREATE POLICY payment_events_admin_read ON public.payment_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY inventory_reservations_admin_read ON public.inventory_reservations
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY ai_usage_admin_read ON public.ai_usage_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY recommendation_admin_read ON public.recommendation_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY handoffs_admin_read ON public.commercial_handoffs
  FOR SELECT TO authenticated
  USING (public.is_admin());
