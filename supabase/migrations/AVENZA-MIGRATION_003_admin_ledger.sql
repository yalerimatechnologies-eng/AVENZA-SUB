-- AVENZA MIGRATION 003: admin operations, wallet ledger, support, announcements, providers.
-- ADDITIVE. Review and test on a copy of the database first. Apply 002 before this file.
-- Rollback: AVENZA-MIGRATION_003_rollback.sql

-- Admin check used by every policy and function below. Needs a two-factor (aal2) session.
CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin' AND status = 'active')
    AND coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_status_check CHECK (status IN ('active', 'suspended'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Make sure the super admin account has a profile row with the admin role.
INSERT INTO public.profiles (id, email, full_name, role)
SELECT id, email, 'AVENZA Super Administrator', 'super_admin' FROM auth.users WHERE email = 'super@avenzsubng.com'
ON CONFLICT (id) DO UPDATE SET role = 'super_admin';

-- Clients may never write money or role columns directly.
REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, phone, state, biometrics_enabled, updated_at) ON public.profiles TO authenticated;

-- ---------------------------------------------------------------- ledger
CREATE TABLE IF NOT EXISTS public.wallet_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('FUNDING','PURCHASE','REFUND','ADMIN_CREDIT','ADMIN_DEBIT','REVERSAL')),
  direction TEXT NOT NULL CHECK (direction IN ('CREDIT','DEBIT')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  balance_after NUMERIC(12,2) NOT NULL CHECK (balance_after >= 0),
  reference TEXT NOT NULL UNIQUE,            -- idempotency key: a repeat is ignored
  transaction_id UUID REFERENCES public.transactions(id),
  reason TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ledger_user_idx ON public.wallet_ledger (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.block_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Ledger entries are append-only'; END $$;
DROP TRIGGER IF EXISTS ledger_append_only ON public.wallet_ledger;
CREATE TRIGGER ledger_append_only BEFORE UPDATE OR DELETE ON public.wallet_ledger FOR EACH ROW EXECUTE FUNCTION public.block_mutation();

ALTER TABLE public.wallet_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own ledger" ON public.wallet_ledger;
CREATE POLICY "Own ledger" ON public.wallet_ledger FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Admin ledger" ON public.wallet_ledger;
CREATE POLICY "Admin ledger" ON public.wallet_ledger FOR SELECT USING (public.is_super_admin());
-- No insert, update or delete policies: only the functions below can write.

-- ---------------------------------------------------------------- support, announcements, providers, webhooks
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 120),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 3 AND 4000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','pending','resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 3 AND 2000),
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.provider_configs (   -- NO secrets here. Keys live in server environment variables.
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_configuration' CHECK (status IN ('awaiting_configuration','sandbox','live','disabled')),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT false,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, event_id)
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Own tickets read" ON public.support_tickets;
CREATE POLICY "Own tickets read" ON public.support_tickets FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());
DROP POLICY IF EXISTS "Own tickets create" ON public.support_tickets;
CREATE POLICY "Own tickets create" ON public.support_tickets FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'open');
DROP POLICY IF EXISTS "Admin tickets update" ON public.support_tickets;
CREATE POLICY "Admin tickets update" ON public.support_tickets FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Read active announcements" ON public.announcements;
CREATE POLICY "Read active announcements" ON public.announcements FOR SELECT USING (active OR public.is_super_admin());
DROP POLICY IF EXISTS "Admin announcements" ON public.announcements;
CREATE POLICY "Admin announcements" ON public.announcements FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Admin providers" ON public.provider_configs;
CREATE POLICY "Admin providers" ON public.provider_configs FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS "Admin webhooks" ON public.webhook_events;
CREATE POLICY "Admin webhooks" ON public.webhook_events FOR SELECT USING (public.is_super_admin());

-- Services catalogue: replace the open FOR ALL policy with an explicit admin one.
DROP POLICY IF EXISTS "Super Admins can manage services" ON public.services_catalog;
CREATE POLICY "Super Admins can manage services" ON public.services_catalog FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
-- Only show customers services that are switched on.
DROP POLICY IF EXISTS "Public read active services" ON public.services_catalog;
CREATE POLICY "Public read active services" ON public.services_catalog FOR SELECT USING (is_active OR public.is_super_admin());

-- Admin reads of everything else
DROP POLICY IF EXISTS "Super Admins can read all transactions" ON public.transactions;
CREATE POLICY "Super Admins can read all transactions" ON public.transactions FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS "Super Admins can read audit logs" ON public.audit_logs;
CREATE POLICY "Super Admins can read audit logs" ON public.audit_logs FOR SELECT USING (public.is_super_admin());

CREATE INDEX IF NOT EXISTS tx_user_idx ON public.transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tx_status_idx ON public.transactions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_created_idx ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);

-- ---------------------------------------------------------------- privileged functions
CREATE OR REPLACE FUNCTION public.admin_audit(p_action TEXT, p_resource TEXT, p_id TEXT, p_details JSONB) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.audit_logs (actor_id, actor_email, actor_role, action, resource_type, resource_id, status, details)
  VALUES (auth.uid(), (SELECT email FROM public.profiles WHERE id = auth.uid()), 'super_admin', p_action, p_resource, p_id, 'SUCCESS', p_details);
$$;
REVOKE ALL ON FUNCTION public.admin_audit(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_adjust_wallet(p_user UUID, p_amount NUMERIC, p_direction TEXT, p_reason TEXT, p_reference TEXT)
RETURNS NUMERIC LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_bal NUMERIC; v_new NUMERIC; v_prev NUMERIC;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Not authorised' USING ERRCODE = '42501'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Enter a valid amount'; END IF;
  IF p_direction NOT IN ('CREDIT','DEBIT') THEN RAISE EXCEPTION 'Invalid direction'; END IF;
  IF coalesce(length(trim(p_reason)), 0) < 5 THEN RAISE EXCEPTION 'A reason of at least 5 characters is required'; END IF;
  IF coalesce(length(p_reference), 0) < 8 THEN RAISE EXCEPTION 'Missing reference'; END IF;
  SELECT balance_after INTO v_prev FROM public.wallet_ledger WHERE reference = p_reference;
  IF FOUND THEN RETURN v_prev; END IF;                       -- repeat of the same request: no second change
  SELECT wallet_balance INTO v_bal FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
  v_new := CASE WHEN p_direction = 'CREDIT' THEN v_bal + p_amount ELSE v_bal - p_amount END;
  IF v_new < 0 THEN RAISE EXCEPTION 'Balance cannot go below zero'; END IF;
  UPDATE public.profiles SET wallet_balance = v_new, updated_at = NOW() WHERE id = p_user;
  INSERT INTO public.wallet_ledger (user_id, entry_type, direction, amount, balance_after, reference, reason, created_by)
  VALUES (p_user, CASE WHEN p_direction = 'CREDIT' THEN 'ADMIN_CREDIT' ELSE 'ADMIN_DEBIT' END, p_direction, p_amount, v_new, p_reference, trim(p_reason), auth.uid());
  PERFORM public.admin_audit('WALLET_ADJUSTMENT', 'profiles', p_user::TEXT, jsonb_build_object('direction', p_direction, 'amount', p_amount, 'before', v_bal, 'after', v_new, 'reason', trim(p_reason)));
  RETURN v_new;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_account_status(p_user UUID, p_status TEXT, p_reason TEXT) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Not authorised' USING ERRCODE = '42501'; END IF;
  IF p_status NOT IN ('active','suspended') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own status'; END IF;
  IF coalesce(length(trim(p_reason)), 0) < 5 THEN RAISE EXCEPTION 'A reason is required'; END IF;
  UPDATE public.profiles SET status = p_status, updated_at = NOW() WHERE id = p_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
  PERFORM public.admin_audit('ACCOUNT_STATUS_CHANGED', 'profiles', p_user::TEXT, jsonb_build_object('status', p_status, 'reason', trim(p_reason)));
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(p_user UUID, p_role TEXT, p_reason TEXT) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Not authorised' USING ERRCODE = '42501'; END IF;
  IF p_role NOT IN ('customer','agent','super_admin') THEN RAISE EXCEPTION 'Invalid role'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own role'; END IF;
  IF coalesce(length(trim(p_reason)), 0) < 5 THEN RAISE EXCEPTION 'A reason is required'; END IF;
  UPDATE public.profiles SET role = p_role, updated_at = NOW() WHERE id = p_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Customer not found'; END IF;
  PERFORM public.admin_audit('ROLE_CHANGED', 'profiles', p_user::TEXT, jsonb_build_object('role', p_role, 'reason', trim(p_reason)));
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_service(p_service UUID, p_active BOOLEAN, p_cost NUMERIC, p_selling NUMERIC) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Not authorised' USING ERRCODE = '42501'; END IF;
  IF p_cost < 0 OR p_selling < 0 THEN RAISE EXCEPTION 'Prices cannot be negative'; END IF;
  UPDATE public.services_catalog SET is_active = p_active, cost_price = p_cost, selling_price = p_selling, updated_at = NOW() WHERE id = p_service;
  IF NOT FOUND THEN RAISE EXCEPTION 'Service not found'; END IF;
  PERFORM public.admin_audit('SERVICE_UPDATED', 'services_catalog', p_service::TEXT, jsonb_build_object('active', p_active, 'cost', p_cost, 'selling', p_selling));
END $$;

REVOKE ALL ON FUNCTION public.admin_adjust_wallet(UUID, NUMERIC, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_account_status(UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_role(UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_service(UUID, BOOLEAN, NUMERIC, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_wallet(UUID, NUMERIC, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_account_status(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_role(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_service(UUID, BOOLEAN, NUMERIC, NUMERIC) TO authenticated;
-- Each function re-checks is_super_admin() itself, so the grant alone gives a normal customer nothing.
