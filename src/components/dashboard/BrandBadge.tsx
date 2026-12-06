import { useState } from 'react';

const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const initials = (n: string) => n.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** Shows /logos/<name>.png when you have added it, otherwise the provider's initials. */
export function BrandBadge({ name, size = 40 }: { name: string; size?: number }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className="av-badge" style={{ width: size, height: size }} aria-hidden="true">
      {!loaded && <b style={{ fontSize: size * 0.34 }}>{initials(name)}</b>}
      <img src={`/logos/${slug(name)}.png`} alt="" loading="lazy" onLoad={() => setLoaded(true)} onError={(e) => { e.currentTarget.style.display = 'none'; }} className={loaded ? 'w-full h-full object-contain' : 'hidden'} />
    </span>
  );
}
