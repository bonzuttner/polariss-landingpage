'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { featuredVideos, type Video } from '@/lib/videos/types';
import { FeaturedVideos } from './FeaturedVideos';
import styles from './videos.module.css';

export function HomeVideos({ videos }: { videos: Video[] }) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const selected = featuredVideos(videos, 'homePosition');
  if (!selected.length) return null;
  return <section className={styles.home} aria-labelledby="home-videos-title">
    <div className={styles.homeHeading}><div><h2 id="home-videos-title">動画でわかるPOLARISS</h2><p>仕組みも、使い方も。まずは動画で確かめる。</p></div><Link href="/videos" className={styles.secondary}>動画をすべて見る <ArrowRight size={22} aria-hidden="true" /></Link></div>
    <FeaturedVideos videos={selected} home playingId={playingId} onPlay={setPlayingId} />
  </section>;
}
