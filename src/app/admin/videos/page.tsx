import Link from 'next/link';
import { AdminShell } from '@/components/admin/AdminShell/AdminShell';
import { categoryLabel, positionLabel } from '@/lib/videos/types';
import { requireAdminPageAccess } from '@/server/auth';
import { getAdminVideos } from '@/server/video-service';
import '@/components/admin/VideoEditor/video-editor.css';

export default async function AdminVideosPage() {
  await requireAdminPageAccess();
  const videos = await getAdminVideos();
  return <AdminShell title="動画管理" description="YouTubeのURLを登録して、動画ページやTOPへの掲載を管理します。">
    <div className="table-actions"><Link className="button button-primary" href="/admin/videos/new">動画を登録する</Link><Link className="button button-dark" href="/videos" target="_blank">公開ページを確認 ↗</Link></div>
    <p>各動画の編集画面で、TOPと動画ページ「はじめての方へ」の掲載位置を別々に選べます。それぞれ左メイン・右上・右下の最大3本です。表示順はカテゴリ一覧に適用されます。</p>
    <div className="admin-video-list">
      {videos.length ? videos.map((video) => <Link className="admin-video-row" href={`/admin/videos/${video.id}`} key={video.id}>
        <strong>{video.title}</strong><span>{categoryLabel(video.category)}</span><span>{video.status === 'published' ? '公開中' : '下書き'}</span><span>TOP：{positionLabel(video.homePosition)}<br />はじめて：{positionLabel(video.introPosition)}<br />一覧の順番：{video.sortOrder}</span>
      </Link>) : <p>動画はまだ登録されていません。YouTubeに投稿した動画のURLから登録できます。</p>}
    </div>
  </AdminShell>;
}
