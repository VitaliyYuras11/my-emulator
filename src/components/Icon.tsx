import { ICONS } from './fbIcons';

export default function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const ic = ICONS[name];
  if (!ic) return null;
  return (
    <svg
      className="svg"
      width={size}
      height={size}
      viewBox={ic.vb}
      fill="currentColor"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: ic.html }}
    />
  );
}
