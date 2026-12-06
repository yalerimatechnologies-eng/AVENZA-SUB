import { useEffect, useState } from 'react';

export const REFRESH_FLAG = 'avenza_refreshed';
let allow = false;
/** Call just before sending the customer to another site on purpose (for example Paystack checkout). */
export const allowLeave = () => { allow = true; };

/**
 * While signed in: F5 / Ctrl+R open our permission card, and any other reload or tab close
 * triggers the browser's own "Leave site?" warning. Pull-to-refresh is switched off.
 */
export function useRefreshGuard(enabled: boolean) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const before = (e: BeforeUnloadEvent) => { if (allow) return; e.preventDefault(); e.returnValue = ''; };
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) { e.preventDefault(); setAsking(true); }
    };
    window.addEventListener('beforeunload', before);
    window.addEventListener('keydown', keys);
    document.documentElement.style.overscrollBehaviorY = 'none';
    document.body.style.overscrollBehaviorY = 'none';
    return () => {
      window.removeEventListener('beforeunload', before);
      window.removeEventListener('keydown', keys);
      document.documentElement.style.overscrollBehaviorY = '';
      document.body.style.overscrollBehaviorY = '';
    };
  }, [enabled]);
  const reload = () => {
    allow = true;
    try { sessionStorage.setItem(REFRESH_FLAG, '1'); } catch { /* optional */ }
    window.location.reload();
  };
  return { asking, ask: () => setAsking(true), cancel: () => setAsking(false), reload };
}
