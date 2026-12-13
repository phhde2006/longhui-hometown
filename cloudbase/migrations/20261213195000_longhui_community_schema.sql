-- Migration: 20261213195000_longhui_community_schema
-- Purpose: 为「LONGHUI · 山河有故人」建立 CloudBase PostgreSQL 社区后端（山河留墨留言墙、数字非遗云画廊、归乡乡镇打卡统计）
-- Security: 全表开启 RLS，仅面向客户端 Publishable Key (anon / authenticated) 授予最小只读/受控写入权限，点赞与计数经受控 SECURITY DEFINER RPC 原子更新

-- 1. 山河留墨 · 故乡留言墙
CREATE TABLE IF NOT EXISTS public.hometown_guestbook (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nickname TEXT NOT NULL CHECK (char_length(btrim(nickname)) BETWEEN 1 AND 24),
  township TEXT NOT NULL CHECK (char_length(btrim(township)) BETWEEN 1 AND 24),
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 2 AND 200),
  scene_tag TEXT NOT NULL DEFAULT 'human-longhui' CHECK (char_length(scene_tag) <= 32),
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guestbook_created_at
  ON public.hometown_guestbook (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_guestbook_township_created
  ON public.hometown_guestbook (township, created_at DESC);

-- 2. 数字非遗云画廊（支持花瑶数字挑花 / 滩头数字年画 / 山谷声纹 / 记忆卡片专属链接分享）
CREATE TABLE IF NOT EXISTS public.shared_artworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('stitch', 'print', 'sound', 'memory')),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 60),
  creator_name TEXT NOT NULL DEFAULT '隆回故人' CHECK (char_length(btrim(creator_name)) BETWEEN 1 AND 24),
  region TEXT NOT NULL DEFAULT '湖南省邵阳市隆回县' CHECK (char_length(btrim(region)) BETWEEN 1 AND 48),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 240),
  image_data_url TEXT NOT NULL CHECK (
    image_data_url LIKE 'data:image/%' AND char_length(image_data_url) <= 160000
  ),
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_artworks_created_at
  ON public.shared_artworks (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_artworks_kind_created
  ON public.shared_artworks (kind, created_at DESC);

-- 3. 归乡足迹与隆回乡镇打卡统计
CREATE TABLE IF NOT EXISTS public.homecoming_stats (
  township TEXT PRIMARY KEY,
  visit_count INTEGER NOT NULL DEFAULT 0 CHECK (visit_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.homecoming_stats (township, visit_count) VALUES
  ('桃花坪 / 桃洪镇', 1),
  ('虎形山瑶族乡', 1),
  ('滩头镇', 1),
  ('司门前镇', 1),
  ('小沙江镇', 1),
  ('七江镇', 1),
  ('白马山 / 北山', 1),
  ('远方故人', 1)
ON CONFLICT (township) DO NOTHING;

-- 预置两条文化开篇示范留墨（仅在表为空时插入）
INSERT INTO public.hometown_guestbook (nickname, township, message, scene_tag, likes)
SELECT '雪峰守山人', '虎形山瑶族乡', '山雾起时听见花瑶山歌，挑花二十五万针里藏着雪峰山的风与光。欢迎每一位从远方归来的隆回故人。', 'huayao-mountain', 3
WHERE NOT EXISTS (SELECT 1 FROM public.hometown_guestbook);

INSERT INTO public.hometown_guestbook (nickname, township, message, scene_tag, likes)
SELECT '资水渡客', '滩头镇', '百日成竹纸，一印见朱砂。无论走多远，年画里的红灯笼与资水岸边的炊烟总在记忆里亮着。', 'tantou-paper-fire', 2
WHERE (SELECT count(*) FROM public.hometown_guestbook) < 2;

-- 4. 最小表级权限（禁止前端直接 UPDATE / DELETE 任意行）
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT ON public.hometown_guestbook TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.hometown_guestbook_id_seq TO anon, authenticated;
GRANT SELECT, INSERT ON public.shared_artworks TO anon, authenticated;
GRANT SELECT ON public.homecoming_stats TO anon, authenticated;

-- 5. 开启行级安全策略（RLS）
ALTER TABLE public.hometown_guestbook ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_artworks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homecoming_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS guestbook_public_select ON public.hometown_guestbook;
CREATE POLICY guestbook_public_select ON public.hometown_guestbook
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS guestbook_public_insert ON public.hometown_guestbook;
CREATE POLICY guestbook_public_insert ON public.hometown_guestbook
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(btrim(nickname)) BETWEEN 1 AND 24
    AND char_length(btrim(township)) BETWEEN 1 AND 24
    AND char_length(btrim(message)) BETWEEN 2 AND 200
    AND likes = 0
  );

DROP POLICY IF EXISTS artworks_public_select ON public.shared_artworks;
CREATE POLICY artworks_public_select ON public.shared_artworks
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS artworks_public_insert ON public.shared_artworks;
CREATE POLICY artworks_public_insert ON public.shared_artworks
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    kind IN ('stitch', 'print', 'sound', 'memory')
    AND char_length(btrim(title)) BETWEEN 1 AND 60
    AND char_length(btrim(creator_name)) BETWEEN 1 AND 24
    AND image_data_url LIKE 'data:image/%'
    AND char_length(image_data_url) <= 160000
    AND likes = 0
  );

DROP POLICY IF EXISTS homecoming_stats_public_select ON public.homecoming_stats;
CREATE POLICY homecoming_stats_public_select ON public.homecoming_stats
  FOR SELECT TO anon, authenticated
  USING (true);

-- 6. 安全原子 RPC 函数（固定 search_path 防注入，仅允许单步 +1 计数）
CREATE OR REPLACE FUNCTION public.increment_guestbook_like(row_id BIGINT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_likes INTEGER;
BEGIN
  UPDATE public.hometown_guestbook
  SET likes = likes + 1
  WHERE id = row_id
  RETURNING likes INTO new_likes;
  RETURN COALESCE(new_likes, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_artwork_like(work_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_likes INTEGER;
BEGIN
  UPDATE public.shared_artworks
  SET likes = likes + 1
  WHERE id = work_id
  RETURNING likes INTO new_likes;
  RETURN COALESCE(new_likes, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_homecoming_visit(target_township TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  safe_town TEXT;
  new_count INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM public.homecoming_stats WHERE township = target_township) THEN
    safe_town := target_township;
  ELSE
    safe_town := '远方故人';
  END IF;

  UPDATE public.homecoming_stats
  SET visit_count = visit_count + 1, updated_at = now()
  WHERE township = safe_town
  RETURNING visit_count INTO new_count;

  RETURN COALESCE(new_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.increment_guestbook_like(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_artwork_like(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_homecoming_visit(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.increment_guestbook_like(BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_artwork_like(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_homecoming_visit(TEXT) TO anon, authenticated;
