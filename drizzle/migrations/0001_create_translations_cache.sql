CREATE TABLE public.translations (
  source_hash text NOT NULL,
  lang text NOT NULL,
  source text NOT NULL,
  translated text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source_hash, lang)
);
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;