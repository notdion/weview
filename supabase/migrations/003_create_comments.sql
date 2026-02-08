-- Create comments table
CREATE TABLE IF NOT EXISTS public.comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  text TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  unresolved BOOLEAN DEFAULT TRUE NOT NULL,
  screenshot_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Comments are viewable by everyone"
  ON public.comments FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create comments"
  ON public.comments FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Comment owners and session owners can update comments"
  ON public.comments FOR UPDATE
  USING (
    auth.uid() = user_id
    OR auth.uid() IN (
      SELECT host_user_id FROM public.sessions WHERE id = session_id
    )
  );

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.comments;

-- Indexes
CREATE INDEX idx_comments_session_id ON public.comments(session_id);
CREATE INDEX idx_comments_unresolved ON public.comments(unresolved);
