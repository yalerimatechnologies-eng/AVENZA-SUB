import { useState } from 'react';
import { MessageCircle, Phone, X, Headset } from 'lucide-react';
import { SUPPORT_DISPLAY, callUrl, whatsappUrl } from '../lib/support';

/** Floating support button: WhatsApp chat and phone call. */
export function SupportFab({ raised = false }: { raised?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fixed right-4 z-50 flex flex-col items-end gap-2" style={{ bottom: raised ? 'calc(6rem + env(safe-area-inset-bottom))' : 'calc(1rem + env(safe-area-inset-bottom))' }}>
      {open && (
        <>
          <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="av-fab-pill av-fab-wa"><MessageCircle className="w-5 h-5" />WhatsApp chat</a>
          <a href={callUrl} className="av-fab-pill av-fab-call"><Phone className="w-5 h-5" />Call {SUPPORT_DISPLAY}</a>
        </>
      )}
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close support options' : 'Open support options'} className="av-fab">
        {open ? <X className="w-6 h-6" /> : <Headset className="w-6 h-6" />}
      </button>
    </div>
  );
}

export function WhatsAppRow() {
  return (
    <a href={whatsappUrl('Hello AVENZA support, I need help with my account.')} target="_blank" rel="noopener noreferrer" className="av-wa-row">
      <span className="av-wa-icon"><MessageCircle className="w-5 h-5" /></span>
      <span className="flex-1 min-w-0"><b className="block text-xs">Chat with support on WhatsApp</b><span className="block text-[11px] opacity-80">{SUPPORT_DISPLAY}</span></span>
    </a>
  );
}
