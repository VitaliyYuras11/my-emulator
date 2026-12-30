import type { CSSProperties } from 'react';
import { isDemoVideo } from '../demoApi';

export const isVideo = (url?: string) => !!url && (/\.(mp4|webm|mov)$/i.test(url) || isDemoVideo(url));
export const MEDIA_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime';
export const MEDIA_MAX = 100 * 1024 * 1024;

// images render as <img>; videos are muted and play while hovered, like in Ads Manager
export default function Media({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  if (!isVideo(src)) return <img className={className} style={style} src={src} alt="" />;
  return (
    <video
      className={className}
      style={style}
      src={src + '#t=0.1'}
      muted
      loop
      playsInline
      preload="auto"
      onMouseEnter={(e) => { void e.currentTarget.play().catch(() => {}); }}
      onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0.1; }}
    />
  );
}
