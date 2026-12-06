// Pure helpers (no Deno APIs) so they can be unit tested.
const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lowercase hex HMAC-SHA512 of the raw body, as Paystack's x-paystack-signature header. */
export async function hmacSha512Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signatureMatches(secret: string, body: string, header: string | null): Promise<boolean> {
  if (!secret || !header) return false;
  return safeEqual(await hmacSha512Hex(secret, body), header.trim().toLowerCase());
}

/** Paystack status values mapped to the ones apply_payment() understands. */
export function mapStatus(s: unknown): 'success' | 'failed' | 'abandoned' | 'reversed' | 'pending' {
  switch (String(s)) {
    case 'success': return 'success';
    case 'failed': return 'failed';
    case 'abandoned': return 'abandoned';
    case 'reversed': return 'reversed';
    default: return 'pending';
  }
}
