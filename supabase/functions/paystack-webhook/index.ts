// Receives Paystack events. Deployed WITHOUT JWT verification (Paystack has no Supabase token):
//   supabase functions deploy paystack-webhook --no-verify-jwt
// Safety does not depend on the signature alone: every event is re-checked with Paystack's verify API
// and the database applies it idempotently, so a forged or repeated event cannot credit a wallet.
import { adminClient, json, secretKey, verifyAndApply } from '../_shared/paystack.ts';
import { signatureMatches } from '../_shared/sig.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const raw = await req.text();
  const admin = adminClient();

  const classic = await signatureMatches(secretKey(), raw, req.headers.get('x-paystack-signature'));
  // Newer Paystack accounts may send "Paystack-Signature" (signing secret). Its exact format is not
  // verified here, so such events are accepted for re-verification only, never trusted on their own.
  const newer = req.headers.get('paystack-signature') !== null;
  if (!classic && !newer) {
    console.warn('paystack-webhook: rejected an event with no valid signature');   // not stored: anyone can send junk
    return json({ error: 'Invalid signature' }, 401);
  }

  let event: { event?: string; data?: { id?: number; reference?: string; status?: string; amount?: number; currency?: string } };
  try { event = JSON.parse(raw); } catch { return json({ error: 'Bad payload' }, 400); }
  const reference = event.data?.reference ?? '';
  const eventId = `${event.event ?? 'unknown'}:${event.data?.id ?? reference}`;

  // Keep only what reconciliation needs (no card or customer details).
  const minimal = { event: event.event, reference, status: event.data?.status, amount: event.data?.amount, currency: event.data?.currency };
  const { error: insErr } = await admin.from('webhook_events').insert({ provider: 'paystack', event_id: eventId, signature_valid: classic, payload: minimal });
  if (insErr) {
    if (insErr.code === '23505') {
      const { data: prev } = await admin.from('webhook_events').select('processed').eq('provider', 'paystack').eq('event_id', eventId).maybeSingle();
      if (prev?.processed) return json({ received: true, duplicate: true });   // already handled: acknowledge
    } else {
      console.error('webhook insert', insErr.message);
      return json({ error: 'Temporary problem' }, 500);                         // Paystack will retry
    }
  }

  try {
    if (reference && /^(charge\.|refund\.)/.test(event.event ?? '')) {
      const { data: ours } = await admin.from('payments').select('id').eq('reference', reference).maybeSingle();
      if (ours) await verifyAndApply(admin, reference);                          // not ours: ignore quietly
    }
    await admin.from('webhook_events').update({ processed: true }).eq('provider', 'paystack').eq('event_id', eventId);
    return json({ received: true });
  } catch (e) {
    console.error('webhook process', (e as Error).message);
    return json({ error: 'Temporary problem' }, 500);                           // not marked processed: retry is safe
  }
});
