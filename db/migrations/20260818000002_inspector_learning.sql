-- Inspector MLOps: weak turns, knowledge gaps, operator notes (additive).
CREATE TABLE public.inspector_weak_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_hash text,
  intent text,
  source text,
  failure_kind text NOT NULL
    CHECK (failure_kind IN (
      'no_stock',
      'phase_logic',
      'hallucination',
      'ambiguous_compare',
      'no_catalog_match',
      'discovery_incomplete',
      'unknown'
    )),
  weak_turn_streak integer NOT NULL DEFAULT 1
    CHECK (weak_turn_streak >= 0 AND weak_turn_streak <= 50),
  user_snippet text,
  reply_snippet text,
  product_slugs text[] NOT NULL DEFAULT '{}',
  dropped_slugs text[] NOT NULL DEFAULT '{}',
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX inspector_weak_turns_created_at_idx
  ON public.inspector_weak_turns (created_at DESC);
CREATE INDEX inspector_weak_turns_kind_idx
  ON public.inspector_weak_turns (failure_kind, created_at DESC);

CREATE TABLE public.inspector_knowledge_gaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_key text NOT NULL UNIQUE,
  category_slug text,
  hit_count integer NOT NULL DEFAULT 1 CHECK (hit_count >= 0),
  status text NOT NULL DEFAULT 'needs_context'
    CHECK (status IN ('needs_context', 'fed', 'resolved')),
  last_user_snippet text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.inspector_knowledge_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_key text NOT NULL UNIQUE,
  body text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX inspector_knowledge_gaps_status_idx
  ON public.inspector_knowledge_gaps (status, hit_count DESC);

ALTER TABLE public.inspector_weak_turns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_knowledge_gaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_knowledge_notes ENABLE ROW LEVEL SECURITY;
