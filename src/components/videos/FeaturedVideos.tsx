'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { categoryLabel, type Video } from '@/lib/videos/types';
import { youtubeWatchUrl } from '@/lib/videos/youtube';
import { VideoPlayer, VideoPoster } from './VideoPlayer';
import styles from './videos.module.css';

export function FeaturedVideos({ videos, home = false, playingId, onPlay }: {
  videos: Video[]; home?: boolean; playingId: string | null; onPlay: (id: string | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [openedVideo, setOpenedVideo] = useState<Video | null>(null);
  const [main, ...others] = videos.slice(0, 3);
  if (!main) return null;
  function openVideo(video: Video) {
    onPlay(null);
    setOpenedVideo(video);
    dialog.current?.showModal();
  }
  return <>
    <div className={`${styles.featuredGrid} ${others.length ? '' : styles.single}`}>
      <div className={styles.featuredMain} id={home ? undefined : `video-${main.id}`}>
        <VideoPlayer key={main.id} video={main} playing={playingId === main.id} onPlay={() => onPlay(main.id)} />
      </div>
      <div className={styles.featuredCopy}>
        <h3>{main.title}</h3><p>{main.description}</p>
        {main.category === 'related' && main.channelName ? <p className={styles.featuredSource}>外部チャンネル ／ 投稿元：{main.channelName}</p> : null}
        {!home ? <a className={styles.youtubeLink} href={youtubeWatchUrl(main.youtubeId)} target="_blank" rel="noopener noreferrer">YouTubeで見る ↗</a> : null}
      </div>
      {others.length ? <div className={styles.featuredAside}><div className={styles.featuredStack}>
        {others.map((video) => {
          const content = <><span className={styles.featuredThumb}><VideoPoster video={video} /></span><span className={styles.featuredCaption}><span className={styles.featuredTitle}>{video.title}</span><span className={styles.featuredSource}>{categoryLabel(video.category)}{video.category === 'related' ? ` ／ ${video.channelName}` : ''}</span></span></>;
          return home ? <Link href={`/videos?video=${video.id}#video-${video.id}`} className={styles.featuredEntry} data-position={home ? video.homePosition : video.introPosition} key={video.id} aria-label={`${video.title}を見る`}>{content}</Link> : <button className={styles.featuredEntry} data-position={video.introPosition} type="button" key={video.id} id={`video-${video.id}`} onClick={() => openVideo(video)} aria-label={`${video.title}を再生`}>{content}</button>;
        })}
      </div></div> : null}
    </div>
    <dialog ref={dialog} className={styles.videoDialog} aria-label={openedVideo?.title ?? '動画の再生'} onClose={() => setOpenedVideo(null)} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {openedVideo ? <div className={styles.dialogContent}><button className={styles.dialogClose} type="button" onClick={() => dialog.current?.close()} aria-label="動画を閉じる"><X size={24} /> 閉じる</button><VideoPlayer key={openedVideo.id} video={openedVideo} playing onPlay={() => {}} /><h3>{openedVideo.title}</h3>{openedVideo.channelName ? <p>投稿元：{openedVideo.channelName}</p> : null}<a className={styles.youtubeLink} href={youtubeWatchUrl(openedVideo.youtubeId)} target="_blank" rel="noopener noreferrer">YouTubeで見る ↗</a></div> : null}
    </dialog>
  </>;
}
