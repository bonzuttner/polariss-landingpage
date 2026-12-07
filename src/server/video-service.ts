import { randomUUID } from 'node:crypto';
import type { Video } from '@/lib/videos/types';
import { videoInputSchema, type VideoEditorInput } from '@/lib/videos/validation';
import { youtubeIdFromUrl } from '@/lib/videos/youtube';
import { execute, nowIso, queryFirst, queryRows, runInTransaction } from '@/server/db';

type VideoRow = { id: string; title: string; description: string; youtube_id: string; category: Video['category']; channel_name: string; duration_seconds: number | null; thumbnail_url: string; show_on_home: number; home_position: Video['homePosition']; intro_position: Video['introPosition']; sort_order: number; status: Video['status']; updated_at: string };
function mapVideo(row: VideoRow): Video {
  return { id: row.id, title: row.title, description: row.description, youtubeId: row.youtube_id, category: row.category, channelName: row.channel_name, durationSeconds: row.duration_seconds === null ? null : Number(row.duration_seconds), thumbnailUrl: row.thumbnail_url, showOnHome: Boolean(row.home_position), homePosition: row.home_position, introPosition: row.intro_position, sortOrder: Number(row.sort_order), status: row.status, updatedAt: row.updated_at };
}
export async function getPublishedVideos(): Promise<Video[]> {
  return (await queryRows<VideoRow>("SELECT * FROM videos WHERE status = 'published' ORDER BY sort_order ASC, created_at DESC, id ASC")).map(mapVideo);
}
export async function getHomeVideos(): Promise<Video[]> {
  return (await queryRows<VideoRow>("SELECT * FROM videos WHERE status = 'published' AND home_position IS NOT NULL ORDER BY CASE home_position WHEN 'main' THEN 0 WHEN 'side_top' THEN 1 ELSE 2 END LIMIT 3")).map(mapVideo);
}
export async function getAdminVideos(): Promise<Video[]> {
  return (await queryRows<VideoRow>('SELECT * FROM videos ORDER BY sort_order ASC, created_at DESC, id ASC')).map(mapVideo);
}
export async function getVideoById(id: string): Promise<Video | null> {
  const row = await queryFirst<VideoRow>('SELECT * FROM videos WHERE id = ?', [id]);
  return row ? mapVideo(row) : null;
}
export async function saveVideo(id: string | null, payload: VideoEditorInput): Promise<Video | null> {
  const input = videoInputSchema.parse(payload);
  const videoId = id ?? randomUUID();
  const exists = await runInTransaction(async (db) => {
    // Check inside the transaction so a missing update cannot displace another video.
    if (id) {
      const found = await db.exec('SELECT id FROM videos WHERE id = ?', [id]);
      if (!found[0]?.values.length) return false;
    }
    if (input.status === 'published') {
      if (input.homePosition) await db.run("UPDATE videos SET home_position = NULL, show_on_home = 0, updated_at = ? WHERE status = 'published' AND home_position = ? AND id <> ?", [nowIso(), input.homePosition, videoId]);
      if (input.introPosition) await db.run("UPDATE videos SET intro_position = NULL, updated_at = ? WHERE status = 'published' AND intro_position = ? AND id <> ?", [nowIso(), input.introPosition, videoId]);
    }
    const values = [input.title, input.description, youtubeIdFromUrl(input.youtubeUrl)!, input.category, input.channelName, input.durationSeconds, input.thumbnailUrl, Number(Boolean(input.homePosition)), input.homePosition, input.introPosition, input.sortOrder, input.status, nowIso()];
    if (id) {
      await db.run('UPDATE videos SET title = ?, description = ?, youtube_id = ?, category = ?, channel_name = ?, duration_seconds = ?, thumbnail_url = ?, show_on_home = ?, home_position = ?, intro_position = ?, sort_order = ?, status = ?, updated_at = ? WHERE id = ?', [...values, id]);
    } else {
      await db.run('INSERT INTO videos (title, description, youtube_id, category, channel_name, duration_seconds, thumbnail_url, show_on_home, home_position, intro_position, sort_order, status, updated_at, id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [...values, videoId, nowIso()]);
    }
    return true;
  });
  if (!exists) return null;
  return getVideoById(videoId);
}
export async function deleteVideo(id: string) { await execute('DELETE FROM videos WHERE id = ?', [id]); }
