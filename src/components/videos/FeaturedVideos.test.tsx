import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { featuredVideos, type Video } from '@/lib/videos/types';
import { FeaturedVideos } from './FeaturedVideos';
import { VideoLibrary } from './VideoLibrary';

vi.mock('./VideoPlayer', () => ({ VideoPlayer: ({ video, playing }: { video: Video; playing: boolean }) => <div data-playing={playing}>{video.title}のプレーヤー</div>, VideoPoster: () => <span>サムネイル</span> }));
const videos: Video[] = ['紹介A', '紹介B', '紹介C', '紹介D'].map((title, index) => ({ id: String(index), title, description: '', youtubeId: 'M7lc1UVf-VE', category: 'beginner', channelName: '', durationSeconds: null, thumbnailUrl: '', showOnHome: true, homePosition: null, introPosition: (['main', 'side_top', 'side_bottom', null] as const)[index], sortOrder: index, status: 'published', updatedAt: '' }));
afterEach(cleanup);
describe('fixed featured videos', () => {
  it('shows one main and two secondary videos without carousel controls or duplicate selectors', () => {
    render(<FeaturedVideos videos={videos} playingId={null} onPlay={vi.fn()} />);
    expect(screen.getByText('紹介Aのプレーヤー')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '紹介Bを再生' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '紹介Cを再生' })).toBeInTheDocument();
    expect(screen.queryByText('紹介D')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '次の動画' })).not.toBeInTheDocument();
  });
  it('opens a secondary video directly, stops the main player and removes the embed on close', () => {
    const play = vi.fn();
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); fireEvent(this, new Event('close')); });
    render(<FeaturedVideos videos={videos} playingId="0" onPlay={play} />);
    fireEvent.click(screen.getByRole('button', { name: '紹介Bを再生' }));
    expect(play).toHaveBeenCalledWith(null);
    expect(screen.getByRole('dialog', { name: '紹介B' })).toBeInTheDocument();
    expect(screen.getByText('紹介Bのプレーヤー')).toHaveAttribute('data-playing', 'true');
    fireEvent.click(screen.getByRole('button', { name: '動画を閉じる' }));
    expect(screen.queryByText('紹介Bのプレーヤー')).not.toBeInTheDocument();
  });
  it('keeps additional beginner videos reachable in the list', () => {
    render(<VideoLibrary videos={videos} filter="all" />);
    expect(screen.getByText('紹介Dのプレーヤー')).toBeInTheDocument();
    expect(screen.getAllByText('紹介Aのプレーヤー')).toHaveLength(1);
  });
  it('sorts by slots and tolerates a missing main without hiding other assigned videos', () => {
    expect(featuredVideos([...videos].reverse(), 'introPosition').map((v) => v.id)).toEqual(['0', '1', '2']);
    expect(featuredVideos(videos.slice(1), 'introPosition').map((v) => v.id)).toEqual(['1', '2']);
  });
});
