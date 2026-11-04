interface P { n: string; s?: number; fill?: boolean }

const paths: Record<string, string> = {
  heart: 'M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.600 4.500 6.800 4.500c2 0 3.800 1.100 5.200 3 1.400-1.900 3.200-3 5.200-3 3.200 0 5.200 3.100 4 6.600-1.700 4.800-9.200 9.400-9.200 9.400z',
  comment: 'M20.5 11.500c0 4.100-3.800 7.500-8.500 7.500-1 0-2-.15-2.900-.45L4 20l1.400-3.900C4 14.800 3.500 13.200 3.500 11.500 3.500 7.400 7.300 4 12 4s8.500 3.400 8.500 7.500z',
  repost: 'M4 11V9a3 3 0 013-3h11m0 0l-3-3m3 3l-3 3M20 13v2a3 3 0 01-3 3H6m0 0l3 3m-3-3l3-3',
  send: 'M21 3L3 10.500l7 2.500 2.500 7L21 3zM10 13l11-10',
  bookmark: 'M6 3.500h12v17l-6-4.500-6 4.500z',
  play: 'M7 4.500v15l13-7.500z',
  volume: 'M4 9.500h4l5-4v13l-5-4H4zM16 9a4 4 0 010 6m2.500-8.500a7.500 7.500 0 010 11',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  vdots: 'M12 5.500v.01M12 12v.01M12 18.500v.01',
  like: 'M7 11v9H3v-9h4zm0 0l4-7c1.500 0 2.500 1 2.500 2.500V9h5.500a2 2 0 012 2.300l-1 6.500a2 2 0 01-2 1.700H7',
  share: 'M14 4l7 7-7 7v-4c-6 0-9 2-11 6 1-7 4-11 11-12z',
  link: 'M10 14a4 4 0 005.600 0l3-3a4 4 0 00-5.600-5.600l-1 1M14 10a4 4 0 00-5.600 0l-3 3a4 4 0 005.600 5.600l1-1',
  chevron: 'M9 6l6 6-6 6',
  up: 'M6 15l6-6 6 6',
  camera: 'M4 8h3l1.500-2h7L17 8h3v11H4zM12 16.500a3 3 0 100-6 3 3 0 000 6z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  desktop: 'M3 4h18v13H3zM8 21h8M12 17v4',
  phone: 'M7 2.5h10v19H7zM10 5h4M11 18.5h2',
  screen: 'M5 3h14v18H5zM9 6h6',
  check: 'M5 12l4 4L19 6',
};

export default function PIcon({ n, s = 18, fill }: P) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[n]} />
    </svg>
  );
}
