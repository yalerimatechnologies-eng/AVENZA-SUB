export const SUPPORT_DISPLAY = '0916 199 8859';
export const SUPPORT_INTL = '2349161998859';
export const whatsappUrl = (text = 'Hello AVENZA support') => `https://wa.me/${SUPPORT_INTL}?text=${encodeURIComponent(text)}`;
export const callUrl = `tel:+${SUPPORT_INTL}`;
