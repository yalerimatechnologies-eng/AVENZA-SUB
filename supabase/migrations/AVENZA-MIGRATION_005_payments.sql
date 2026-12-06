-- AVENZA migration 005: Paystack payments and idempotent wallet funding.
-- ADDITIVE. Run after 002, 003 and 004. Rollback: AVENZA-MIGRATION_005_rollback.sql
-- Wallets are credited ONLY by apply_payment(), which only the server (service role) can call,
-- and only after the server has verified the payment with Paystack.

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL DEFAULT 'paystack',
  purpose TEXT NOT NULL DEFAULT 'WALLET_FUNDING' CHECK (purpose IN ('WALLET_FUNDING')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'INITIALIZED' CHECK (status IN ('INITIALIZED','PENDING','SUCCESS','FAILED','ABANDONED','REVERSED','MISMATCH')),
  provider_reference TEXT,
  gateway_response TEXT,
  channel TEXT,
  credited BOOLEAN NOT NULL DEFAULT false,
  credited_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS payments_user_idx ON public.payments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_status_idx ON public.payments (status, created_at DESC);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payments FROM anon, authenticated;
GRANT SELECT ON public.payments TO authenticated;
DROP POLICY IF EXISTS "Own payments" ON public.payments;
CREATE POLICY "Own payments" ON public.payments FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Admin payments" ON public.payments;
CREATE POLICY "Admin payments" ON public.payments FOR SELECT USING (public.is_super_admin());

-- p_status is Paystack's verified status mapped by the server: success | failed | abandoned | reversed | pending
CREATE OR REPLACE FUNCTION public.apply_payment(
  p_reference TEXT, p_status TEXT, p_amount_kobo BIGINT, p_currency TEXT,
  p_provider_reference TEXT, p_gateway_response TEXT, p_channel TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay public.payments%ROWTYPE; v_bal NUMERIC; v_new NUMERIC;
BEGIN
  SELECT * INTO pay FROM public.payments WHERE reference = p_reference FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown payment reference'; END IF;

  IF pay.credited THEN                                   -- already paid out: never move it, never credit twice
    IF p_status = 'reversed' AND pay.status <> 'REVERSED' THEN
      UPDATE public.payments SET status = 'REVERSED', gateway_response = p_gateway_response, updated_at = NOW() WHERE id = pay.id;
    END IF;
    RETURN jsonb_build_object('status', CASE WHEN p_status = 'reversed' THEN 'REVERSED' ELSE pay.status END, 'credited', false, 'already_credited', true);
  END IF;

  IF p_status = 'success' THEN
    IF p_amount_kobo IS DISTINCT FROM pay.amount_kobo OR upper(coalesce(p_currency, '')) <> pay.currency THEN
      UPDATE public.payments SET status = 'MISMATCH', provider_reference = p_provider_reference, channel = p_channel,
        gateway_response = left('Amount or currency mismatch: got ' || coalesce(p_amount_kobo::TEXT, '?') || ' ' || coalesce(p_currency, '?') || ', expected ' || pay.amount_kobo || ' ' || pay.currency, 300),
        verified_at = NOW(), updated_at = NOW() WHERE id = pay.id;
      RETURN jsonb_build_object('status', 'MISMATCH', 'credited', false);
    END IF;
    SELECT wallet_balance INTO v_bal FROM public.profiles WHERE id = pay.user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
    v_new := v_bal + pay.amount;
    UPDATE public.profiles SET wallet_balance = v_new, updated_at = NOW() WHERE id = pay.user_id;
    INSERT INTO public.wallet_ledger (user_id, entry_type, direction, amount, balance_after, reference, reason)
    VALUES (pay.user_id, 'FUNDING', 'CREDIT', pay.amount, v_new, 'PAYSTACK-' || pay.reference, 'Paystack payment ' || pay.reference);
    UPDATE public.payments SET status = 'SUCCESS', credited = true, credited_at = NOW(), verified_at = NOW(),
      provider_reference = p_provider_reference, channel = p_channel, gateway_response = p_gateway_response, updated_at = NOW() WHERE id = pay.id;
    RETURN jsonb_build_object('status', 'SUCCESS', 'credited', true, 'balance', v_new);
  END IF;

  UPDATE public.payments SET
    status = CASE p_status WHEN 'failed' THEN 'FAILED' WHEN 'abandoned' THEN 'ABANDONED' WHEN 'reversed' THEN 'REVERSED' ELSE 'PENDING' END,
    provider_reference = coalesce(p_provider_reference, provider_reference), channel = coalesce(p_channel, channel),
    gateway_response = p_gateway_response, verified_at = NOW(), updated_at = NOW()
  WHERE id = pay.id;
  RETURN jsonb_build_object('status', CASE p_status WHEN 'failed' THEN 'FAILED' WHEN 'abandoned' THEN 'ABANDONED' WHEN 'reversed' THEN 'REVERSED' ELSE 'PENDING' END, 'credited', false);
END $$;

REVOKE ALL ON FUNCTION public.apply_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT) TO service_role;
