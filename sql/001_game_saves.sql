-- 汪汪樂園第二階段：玩家雲端存檔
-- 請先在 Neon Console 啟用 Data API，再於 SQL Editor 執行本檔。

CREATE TABLE IF NOT EXISTS public.game_saves (
  user_id text PRIMARY KEY DEFAULT (auth.user_id()),
  game_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.game_saves ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.game_saves TO authenticated;

DROP POLICY IF EXISTS "Players can access their own game save" ON public.game_saves;
CREATE POLICY "Players can access their own game save"
  ON public.game_saves
  FOR ALL
  TO authenticated
  USING ((SELECT auth.user_id()) = user_id)
  WITH CHECK ((SELECT auth.user_id()) = user_id);
