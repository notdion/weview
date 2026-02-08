-- Create CLI tokens table
CREATE TABLE IF NOT EXISTS public.cli_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  token TEXT UNIQUE NOT NULL,
  name TEXT DEFAULT 'Default CLI Token' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  last_used_at TIMESTAMPTZ
);

-- Enable RLS
ALTER TABLE public.cli_tokens ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own tokens"
  ON public.cli_tokens FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create tokens"
  ON public.cli_tokens FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own tokens"
  ON public.cli_tokens FOR DELETE
  USING (auth.uid() = user_id);

-- Index
CREATE INDEX idx_cli_tokens_user_id ON public.cli_tokens(user_id);
CREATE INDEX idx_cli_tokens_token ON public.cli_tokens(token);
