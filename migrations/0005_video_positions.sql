ALTER TABLE videos ADD COLUMN home_position TEXT CHECK (home_position IN ('main', 'side_top', 'side_bottom'));
ALTER TABLE videos ADD COLUMN intro_position TEXT CHECK (intro_position IN ('main', 'side_top', 'side_bottom'));

-- Preserve the existing published TOP selection and beginner videos on upgrade.
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY sort_order ASC, created_at DESC, id ASC) AS position
  FROM videos WHERE status = 'published' AND show_on_home = 1
)
UPDATE videos SET home_position = (
  SELECT CASE position WHEN 1 THEN 'main' WHEN 2 THEN 'side_top' WHEN 3 THEN 'side_bottom' END
  FROM ranked WHERE ranked.id = videos.id
);
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY sort_order ASC, created_at DESC, id ASC) AS position
  FROM videos WHERE status = 'published' AND category = 'beginner'
)
UPDATE videos SET intro_position = (
  SELECT CASE position WHEN 1 THEN 'main' WHEN 2 THEN 'side_top' WHEN 3 THEN 'side_bottom' END
  FROM ranked WHERE ranked.id = videos.id
);
UPDATE videos SET show_on_home = CASE WHEN home_position IS NULL THEN 0 ELSE 1 END;
CREATE UNIQUE INDEX idx_videos_home_position ON videos(home_position) WHERE status = 'published' AND home_position IS NOT NULL;
CREATE UNIQUE INDEX idx_videos_intro_position ON videos(intro_position) WHERE status = 'published' AND intro_position IS NOT NULL;
