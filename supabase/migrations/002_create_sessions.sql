-- Create sessions table
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  host_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  project_name TEXT NOT NULL,
  status TEXT DEFAULT 'active' NOT NULL CHECK (status IN ('active', 'ended', 'paused')),
  tunnel_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Sessions are viewable by everyone"
  ON public.sessions FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create sessions"
  ON public.sessions FOR INSERT
  WITH CHECK (auth.uid() = host_user_id);

CREATE POLICY "Session owners can update their sessions"
  ON public.sessions FOR UPDATE
  USING (auth.uid() = host_user_id);

CREATE POLICY "Session owners can delete their sessions"
  ON public.sessions FOR DELETE
  USING (auth.uid() = host_user_id);

-- Index for quick lookups
CREATE INDEX idx_sessions_host_user_id ON public.sessions(host_user_id);
CREATE INDEX idx_sessions_status ON public.sessions(status);
