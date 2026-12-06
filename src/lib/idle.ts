import { useEffect, useRef, useState } from 'react';

/** Signed in but untouched for this long: the session ends automatically. */
export const IDLE_MS = 30 * 60 * 1000;
const WARN_MS = 60 * 1000;
const KEY = 'avenza_last_active';
export const NOTICE_KEY = 'avenza_notice';

const read = (): number | null => { try { const v = Number(localStorage.getItem(KEY)); return v > 0 ? v : null; } catch { return null; } };
export const markActive = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked */ } };
export const clearActivity = () => { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } };

/**
 * Counts inactivity from taps, keys, scrolls and touches. The last-active time is kept in storage,
 * so closing the tab and coming back after 30 minutes also ends the session.
 * Returns the seconds left once the final minute starts, and `stay` to reset the timer.
 */
export function useIdleLogout(enabled: boolean, onExpire: () => void) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    if (!enabled) { setSecondsLeft(null); return; }
    let lastWrite = 0;
    const touch = () => { const now = Date.now(); if (now - lastWrite > 4000) { lastWrite = now; markActive(); } };
    if (read() === null) markActive();
    const tick = () => {
      const stamp = read() ?? Date.now();
      const left = IDLE_MS - (Date.now() - stamp);
      if (left <= 0) { clearActivity(); expire.current(); return; }
      setSecondsLeft(left <= WARN_MS ? Math.ceil(left / 1000) : null);
    };
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener('visibilitychange', tick);
    const timer = setInterval(tick, 1000);
    tick();
    return () => { events.forEach((e) => window.removeEventListener(e, touch)); document.removeEventListener('visibilitychange', tick); clearInterval(timer); };
  }, [enabled]);

  return { secondsLeft, stay: () => { markActive(); setSecondsLeft(null); } };
}
