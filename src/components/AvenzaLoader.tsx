import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LOADER_MS } from '../lib/hold';

interface AvenzaLoaderProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  className?: string;
}

const boxes = { sm: 64, md: 96, lg: 150, xl: 184 };
// Where each of the nine logo pieces flies in from (percent of a piece)
const FROM = [[-90, -90], [0, -130], [90, -90], [-130, 0], [0, 0], [130, 0], [-90, 90], [0, 130], [90, 90]];

let measured: { ms: number; at: number } | null = null;
async function measure() {
  if (measured && Date.now() - measured.at < 20000) return;
  try {
    const t = performance.now();
    await fetch(`/avenza-logo.png?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.blob());
    measured = { ms: performance.now() - t, at: Date.now() };
  } catch { /* offline: keep estimate */ }
}

function readNetwork() {
  if (navigator.onLine && measured) {
    const s = Math.min(4.5, Math.max(1.4, 0.9 + measured.ms / 450));
    const label = measured.ms < 400 ? 'Fast connection' : measured.ms < 1200 ? 'Average connection' : 'Slow connection';
    return { label: `${label} · ${Math.round(measured.ms)} ms`, seconds: s };
  }
  const c = (navigator as { connection?: { effectiveType?: string; downlink?: number } }).connection;
  if (!navigator.onLine) return { label: 'Offline. Waiting for internet', seconds: 4.5 };
  if (!c?.effectiveType) return { label: 'Connecting', seconds: 2.2 };
  const speed = c.downlink ? ` · about ${c.downlink} Mbps` : '';
  if (/2g/.test(c.effectiveType)) return { label: `Slow network${speed}`, seconds: 3.6 };
  if (c.effectiveType === '3g') return { label: `Fair network${speed}`, seconds: 2.8 };
  return { label: `Good network${speed}`, seconds: (c.downlink ?? 0) >= 5 ? 1.7 : 2.2 };
}

export function AvenzaLoader({ size = 'md', message, className = '' }: AvenzaLoaderProps) {
  const [net, setNet] = useState(readNetwork);
  useEffect(() => {
    const update = () => setNet(readNetwork());
    measure().then(update);
    const c = (navigator as { connection?: EventTarget }).connection;
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    c?.addEventListener('change', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      c?.removeEventListener('change', update);
    };
  }, []);

  const px = boxes[size];
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="relative" style={{ width: px, height: px }}>
        <span className="av-orbit-ring" style={{ animationDuration: `${net.seconds * 0.7}s` }} aria-hidden="true" />
        <div className="absolute inset-[14%]" aria-hidden="true">
          {FROM.map(([x, y], i) => {
            const col = i % 3, row = Math.floor(i / 3);
            return (
              <span key={i} className="av-piece" style={{
                left: `${col * 33.333}%`, top: `${row * 33.333}%`,
                backgroundPosition: `${col * 50}% ${row * 50}%`,
                animationDuration: `${net.seconds}s`, animationDelay: `${(i % 4) * 0.05}s`,
                ['--x' as string]: `${x}%`, ['--y' as string]: `${y}%`,
              }} />
            );
          })}
        </div>
      </div>
      {size !== 'sm' && (
        <>
          {message && <p className="text-sm font-semibold text-white text-center">{message}</p>}
          <p className="text-[11px] text-[#8996AB] text-center">{net.label}</p>
        </>
      )}
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** Full-screen loader with a progress bar that fills in exactly LOADER_MS. */
export function BusyOverlay({ message = 'Please wait' }: { message?: string }) {
  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-5 px-8 av-auth-bg" role="alertdialog" aria-busy="true" aria-label={message}>
      <AvenzaLoader size="xl" message={message} />
      <div className="h-1.5 w-56 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
        <div className="av-fill h-full rounded-full bg-gradient-to-r from-[#2878FF] to-[#21D4F3]" style={{ animationDuration: `${LOADER_MS}ms` }} />
      </div>
      <p className="text-[11px] text-[#8493AA]">Please do not close or refresh this page</p>
    </div>,
    document.body,
  );
}

export default AvenzaLoader;
