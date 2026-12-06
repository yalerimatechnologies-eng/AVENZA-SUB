import { useState } from 'react';
import { MessageCircle, Phone, X, Headset } from 'lucide-react';
import { callUrl, whatsappUrl } from '../lib/support';

/**
 * WhatsApp mark. Uses the official file at public/logos/whatsapp.svg (or .png) when you add it
 * from WhatsApp's brand resources. Until then a plain chat bubble is shown, never a broken image.
 */
export function WhatsAppIcon({ className = 'w-5 h-5' }: { className?: string }) {
  const [src, setSrc] = useState<string | null>('/logos/whatsapp.svg');
  if (!src) return <MessageCircle className={className} aria-hidden="true" />;
  return <img src={src} alt="" aria-hidden="true" className={`${className} object-contain`} onError={() => setSrc(src.endsWith('.svg') ? '/logos/whatsapp.png' : null)} />;
}

/** Compact floating support button. The phone number is never shown; it is only used when tapped. */
export function SupportFab({ raised = false }: { raised?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fixed right-3 z-40 flex flex-col items-end gap-2" style={{ bottom: raised ? 'calc(5.5rem + env(safe-area-inset-bottom))' : 'calc(1rem + env(safe-area-inset-bottom))' }}>
      {open && (
        <>
          <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="av-fab-pill av-fab-wa"><WhatsAppIcon />WhatsApp</a>
          <a href={callUrl} className="av-fab-pill av-fab-call"><Phone className="w-4 h-4" />Call us</a>
        </>
      )}
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close support options' : 'Open support options'} className="av-fab">
        {open ? <X className="w-5 h-5" /> : <Headset className="w-5 h-5" />}
      </button>
    </div>
  );
}

/** Slim row used on the Support page. */
export function WhatsAppRow() {
  return (
    <a href={whatsappUrl('Hello AVENZA support, I need help with my account.')} target="_blank" rel="noopener noreferrer" className="av-wa-row">
      <span className="av-wa-icon"><WhatsAppIcon /></span>
      <b className="flex-1 text-xs">Chat with support on WhatsApp</b>
    </a>
  );
}

/** Two small side-by-side help buttons for the sign-in and sign-up screens. */
export function HelpPills() {
  return (
    <div className="flex items-center justify-center gap-2">
      <span className="text-[11px] text-[#C8D2E1]">Need help?</span>
      <a href={whatsappUrl('Hello AVENZA support, I need help with my account.')} target="_blank" rel="noopener noreferrer" className="av-help av-help-wa" aria-label="Chat with support on WhatsApp"><WhatsAppIcon className="w-4 h-4" />WhatsApp</a>
      <a href={callUrl} className="av-help av-help-call" aria-label="Call support"><Phone className="w-4 h-4" />Call</a>
    </div>
  );
}
