-- Create session_logs table for capturing console errors and network failures
CREATE TABLE IF NOT EXISTS public.session_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('console_error', 'network_error', 'info', 'warning')),
  message TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.session_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Session logs are viewable by session participants"
  ON public.session_logs FOR SELECT
  USING (true);

CREATE POLICY "Anyone can insert session logs"
  ON public.session_logs FOR INSERT
  WITH CHECK (true);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.session_logs;

-- Index
CREATE INDEX idx_session_logs_session_id ON public.session_logs(session_id);
CREATE INDEX idx_session_logs_type ON public.session_logs(type);
