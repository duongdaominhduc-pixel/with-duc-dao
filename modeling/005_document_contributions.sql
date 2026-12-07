-- 005_document_contributions.sql
-- Table for user-submitted study document / book / quiz pack contributions

CREATE TABLE IF NOT EXISTS public.document_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contributor_name TEXT NOT NULL DEFAULT '',
  contribution_type TEXT NOT NULL CHECK (contribution_type IN ('book', 'syllabus', 'quiz_pack', 'other')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 180),
  domain_or_language TEXT NOT NULL DEFAULT '',
  author_or_source TEXT NOT NULL DEFAULT '',
  resource_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_contributions_user_id
  ON public.document_contributions(user_id, created_at DESC);

ALTER TABLE public.document_contributions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.document_contributions TO authenticated;

DROP POLICY IF EXISTS "Users can view own contributions" ON public.document_contributions;
CREATE POLICY "Users can view own contributions"
  ON public.document_contributions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own contributions" ON public.document_contributions;
CREATE POLICY "Users can insert own contributions"
  ON public.document_contributions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
