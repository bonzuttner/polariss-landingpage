// @vitest-environment node
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import initSqlJs from 'sql.js';
import { createClient } from '@libsql/client';
import { describe, expect, it } from 'vitest';

describe.each(['sqlite', 'libsql'])('video position upgrade using %s', (provider) => {
  it('preserves the first three published homepage/beginner videos and leaves all others in the library', async () => {
    const oldSchema = await readFile('migrations/0004_videos.sql', 'utf8');
    const upgrade = await readFile('migrations/0005_video_positions.sql', 'utf8');
    const seed = [0, 4, 2, 3, 1].map((order) => `INSERT INTO videos (id,title,youtube_id,category,show_on_home,sort_order,status,created_at,updated_at) VALUES ('${order}','動画${order}','DGY8RVS-BsA','beginner',1,${order},'${order === 0 ? 'draft' : 'published'}','2026-12-07','2026-12-07');`).join('\n');
    let rows: Record<string, unknown>[];
    if (provider === 'sqlite') {
      const SQL = await initSqlJs({ locateFile: (file) => path.join(process.cwd(), 'node_modules/sql.js/dist', file) });
      const connection = new SQL.Database();
      try { connection.run(oldSchema + seed); connection.run(upgrade); const stmt = connection.prepare('SELECT id, home_position, intro_position, show_on_home FROM videos ORDER BY sort_order'); rows = []; while (stmt.step()) rows.push(stmt.getAsObject()); stmt.free(); } finally { connection.close(); }
    } else {
      const folder = await mkdtemp(path.join(tmpdir(), 'polariss-upgrade-'));
      const client = createClient({ url: `file:${path.join(folder, 'test.db')}` });
      try { await client.executeMultiple(oldSchema + seed + upgrade); rows = (await client.execute('SELECT id, home_position, intro_position, show_on_home FROM videos ORDER BY sort_order')).rows as Record<string, unknown>[]; } finally { client.close(); await rm(folder, { recursive: true, force: true }); }
    }
    expect(rows.map((row) => [row.id, row.home_position, row.intro_position, row.show_on_home])).toEqual([
      ['0', null, null, 0], ['1', 'main', 'main', 1], ['2', 'side_top', 'side_top', 1], ['3', 'side_bottom', 'side_bottom', 1], ['4', null, null, 0],
    ]);
  });
});
