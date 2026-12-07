// @vitest-environment node
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import initSqlJs from 'sql.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ rows: null as null | ((sql: string, args: unknown[]) => Promise<Record<string, unknown>[]>), execute: null as null | ((sql: string, args: unknown[]) => Promise<void>), transaction: null as null | ((callback: (connection: unknown) => Promise<unknown>) => Promise<unknown>) }));
vi.mock('@/server/db', () => ({ nowIso: () => new Date().toISOString(), queryRows: (sql: string, args: unknown[] = []) => db.rows!(sql, args), queryFirst: async (sql: string, args: unknown[] = []) => (await db.rows!(sql, args))[0] ?? null, execute: (sql: string, args: unknown[] = []) => db.execute!(sql, args), runInTransaction: (callback: (connection: unknown) => Promise<unknown>) => db.transaction!(callback) }));
import { deleteVideo, getAdminVideos, getHomeVideos, getPublishedVideos, getVideoById, saveVideo } from './video-service';
import { videoInputSchema } from '@/lib/videos/validation';
const input = (extra = {}) => videoInputSchema.parse({ title: 'テスト動画', youtubeUrl: 'https://youtu.be/M7lc1UVf-VE', category: 'beginner', ...extra });

describe.each(['sqlite', 'libsql'])('video persistence using %s', (provider) => {
  let close: () => Promise<void>;
  beforeAll(async () => {
    const migration = await readFile(path.join(process.cwd(), 'migrations/0004_videos.sql'), 'utf8') + await readFile(path.join(process.cwd(), 'migrations/0005_video_positions.sql'), 'utf8');
    if (provider === 'sqlite') {
      const SQL = await initSqlJs({ locateFile: (file) => path.join(process.cwd(), 'node_modules/sql.js/dist', file) });
      const connection = new SQL.Database(); connection.run(migration);
      db.rows = async (sql, args) => { const statement = connection.prepare(sql); statement.bind(args as never); const rows = []; try { while (statement.step()) rows.push(statement.getAsObject()); return rows; } finally { statement.free(); } };
      db.execute = async (sql, args) => { connection.run(sql, args as never); };
      db.transaction = async (callback) => { connection.run('BEGIN'); try { const result = await callback(connection); connection.run('COMMIT'); return result; } catch (error) { connection.run('ROLLBACK'); throw error; } };
      close = async () => connection.close();
    } else {
      const folder = await mkdtemp(path.join(tmpdir(), 'polariss-videos-'));
      const client = createClient({ url: `file:${path.join(folder, 'test.db')}` }); await client.executeMultiple(migration);
      db.rows = async (sql, args) => (await client.execute({ sql, args: args as never[] })).rows as Record<string, unknown>[];
      db.execute = async (sql, args) => { await client.execute({ sql, args: args as never[] }); };
      db.transaction = async (callback) => { const tx = await client.transaction('write'); try { const result = await callback({ run: (sql: string, args: never[]) => tx.execute({sql, args}), exec: async (sql: string, args: never[]) => { const result = await tx.execute({sql, args}); return [{ columns: result.columns, values: result.rows.map((row) => result.columns.map((column) => row[column])) }]; } }); await tx.commit(); return result; } catch (error) { await tx.rollback(); throw error; } finally { tx.close(); } };
      close = async () => { client.close(); await rm(folder, { recursive: true, force: true }); };
    }
  });
  beforeEach(async () => { await db.execute!('DELETE FROM videos', []); });
  afterAll(async () => { await close(); });
  it('keeps newly registered drafts off public pages and TOP', async () => { const draft = await saveVideo(null, input({ homePosition: 'main' })); expect(draft?.status).toBe('draft'); expect(await getAdminVideos()).toHaveLength(1); expect(await getPublishedVideos()).toHaveLength(0); expect(await getHomeVideos()).toHaveLength(0); });
  it('returns TOP in placement order independently of list order and category', async () => {
    await saveVideo(null, input({ title: '右下', homePosition: 'side_bottom', sortOrder: 1, status: 'published' }));
    await saveVideo(null, input({ title: 'メイン', homePosition: 'main', sortOrder: 9, status: 'published' }));
    await saveVideo(null, input({ title: '右上', homePosition: 'side_top', sortOrder: 3, status: 'published' }));
    await saveVideo(null, input({ title: '非掲載', status: 'published' }));
    expect((await getHomeVideos()).map((video) => video.title)).toEqual(['メイン', '右上', '右下']);
    expect(await getPublishedVideos()).toHaveLength(4);
  });
  it('replaces occupied public slots atomically while keeping both videos in the library', async () => {
    const first = (await saveVideo(null, input({ homePosition: 'main', introPosition: 'side_top', status: 'published' })))!;
    const second = (await saveVideo(null, input({ homePosition: 'main', introPosition: 'main', status: 'published' })))!;
    expect((await getVideoById(first.id))?.homePosition).toBeNull();
    expect((await getVideoById(first.id))?.introPosition).toBe('side_top');
    expect((await getHomeVideos())[0].id).toBe(second.id);
    expect(await getPublishedVideos()).toHaveLength(2);
    await saveVideo(second.id, input({ homePosition: 'main', introPosition: 'side_top', status: 'published' }));
    expect((await getVideoById(first.id))?.introPosition).toBeNull();
  });
  it('does not displace public positions for a draft or a missing update', async () => {
    const current = (await saveVideo(null, input({ homePosition: 'main', introPosition: 'main', status: 'published' })))!;
    const draft = (await saveVideo(null, input({ homePosition: 'main', introPosition: 'main' })))!;
    await saveVideo('missing', input({ homePosition: 'main', introPosition: 'main', status: 'published' }));
    expect((await getHomeVideos())[0].id).toBe(current.id);
    expect((await getVideoById(current.id))?.introPosition).toBe('main');
    await saveVideo(draft.id, input({ homePosition: 'main', introPosition: 'main', status: 'published' }));
    expect((await getVideoById(current.id))?.introPosition).toBeNull();
    expect((await getHomeVideos())[0].id).toBe(draft.id);
  });
  it('saves related-video attribution and canonicalizes a shared URL', async () => { const related = await saveVideo(null, input({ category: 'related', channelName: '投稿元', status: 'published' })); expect(related?.youtubeId).toBe('M7lc1UVf-VE'); expect(related?.channelName).toBe('投稿元'); expect((await getPublishedVideos())[0].category).toBe('related'); });
  it('updates a video, then removes it from public results immediately when unpublished', async () => { const video = (await saveVideo(null, input({ status: 'published', homePosition: 'main' })))!; const updated = await saveVideo(video.id, input({ title: '編集後', youtubeUrl: 'https://www.youtube.com/shorts/aqz-KE-bpKQ', status: 'draft' })); expect(updated?.title).toBe('編集後'); expect(updated?.youtubeId).toBe('aqz-KE-bpKQ'); expect(await getPublishedVideos()).toHaveLength(0); expect(await getHomeVideos()).toHaveLength(0); expect(await getAdminVideos()).toHaveLength(1); });
  it('deletes only the requested video and does not recreate missing updates', async () => { const first = (await saveVideo(null, input()))!; const second = (await saveVideo(null, input()))!; await deleteVideo(first.id); expect(await getVideoById(first.id)).toBeNull(); expect(await getVideoById(second.id)).not.toBeNull(); expect(await saveVideo(first.id, input())).toBeNull(); expect(await getAdminVideos()).toHaveLength(1); });
  it('rejects invalid data before it reaches storage', async () => { await expect(saveVideo(null, { ...input(), youtubeUrl: 'https://evil.example/video' })).rejects.toThrow(); expect(await getAdminVideos()).toHaveLength(0); });
});
