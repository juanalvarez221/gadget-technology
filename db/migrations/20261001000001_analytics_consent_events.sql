-- Analytics ingest must run as the app DB role (not only legacy service_role).
-- page_view / page_dwell: tiempo y rutas de la tienda, además de fichas de producto.

ALTER TYPE public.analytics_event_kind ADD VALUE IF NOT EXISTS 'page_view';
ALTER TYPE public.analytics_event_kind ADD VALUE IF NOT EXISTS 'page_dwell';

GRANT EXECUTE ON FUNCTION public.ingest_analytics_events(jsonb) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.run_analytics_etl(integer) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_expired_analytics_events(integer) TO PUBLIC;
