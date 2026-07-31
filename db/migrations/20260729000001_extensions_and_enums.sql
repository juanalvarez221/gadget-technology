-- Extensions and shared enums
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TYPE public.product_category AS ENUM (
  'portatiles',
  'monitores',
  'componentes',
  'webcams',
  'audio',
  'mouses',
  'impresion'
);

CREATE TYPE public.product_variant AS ENUM (
  'standard',
  'recommended',
  'anchor'
);

CREATE TYPE public.product_certainty AS ENUM (
  'alto',
  'medio',
  'condicionado'
);

CREATE TYPE public.usage_profile AS ENUM (
  'gaming',
  'office',
  'creator',
  'business',
  'general'
);

CREATE TYPE public.product_status AS ENUM (
  'active',
  'archived',
  'draft'
);

CREATE TYPE public.order_status AS ENUM (
  'draft',
  'pending_payment',
  'paid',
  'fulfilled',
  'cancelled',
  'refunded'
);

CREATE TYPE public.payment_status AS ENUM (
  'pending',
  'approved',
  'declined',
  'voided',
  'error'
);

CREATE TYPE public.chat_role AS ENUM (
  'user',
  'advisor',
  'system'
);

CREATE TYPE public.app_role AS ENUM (
  'admin',
  'catalog_manager',
  'support',
  'viewer'
);

CREATE TYPE public.relation_kind AS ENUM (
  'compatible',
  'combo',
  'similar'
);
