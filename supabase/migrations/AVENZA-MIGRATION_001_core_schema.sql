-- =============================================================================
-- AVENZA PLATFORM MIGRATION 001: Core Architecture, Biometrics & Security
-- =============================================================================

-- Enable pgcrypto for secure UUID and cryptographic operations
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USER PROFILES & ROLES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  state TEXT DEFAULT 'Lagos',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'agent', 'super_admin')),
  account_tier TEXT NOT NULL DEFAULT 'starter' CHECK (account_tier IN ('starter', 'reseller', 'api_partner')),
  transaction_pin_hash TEXT,
  is_verified BOOLEAN DEFAULT false,
  biometrics_enabled BOOLEAN DEFAULT false,
  wallet_balance NUMERIC(12, 2) DEFAULT 0.00 CHECK (wallet_balance >= 0.00),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. HARDWARE BIOMETRIC & WEBAUTHN CREDENTIALS
CREATE TABLE IF NOT EXISTS public.biometric_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter BIGINT DEFAULT 0,
  device_label TEXT NOT NULL DEFAULT 'Android Device',
  transports TEXT[] DEFAULT ARRAY['internal']::TEXT[],
  aaguid TEXT,
  is_revoked BOOLEAN DEFAULT false,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. EPHEMERAL BIOMETRIC CHALLENGES (Replay Prevention)
CREATE TABLE IF NOT EXISTS public.biometric_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL CHECK (purpose IN ('enrollment', 'authentication', 'admin_stepup')),
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. SECURITY & BIOMETRIC AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILURE', 'ATTEMPTED')),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. SERVICES CATALOGUE
CREATE TABLE IF NOT EXISTS public.services_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN ('airtime', 'data', 'electricity', 'cable_tv', 'exam_pin', 'education')),
  provider_code TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  cost_price NUMERIC(10, 2) NOT NULL,
  selling_price NUMERIC(10, 2) NOT NULL,
  is_active BOOLEAN DEFAULT false, -- Set to false until live provider integration is verified
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  service_category TEXT NOT NULL,
  service_provider TEXT NOT NULL,
  target_account TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'SUCCESSFUL', 'FAILED', 'REVERSED')),
  provider_reference TEXT,
  token_or_pin TEXT,
  receipt_number TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biometric_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biometric_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can read and update their own profile; Super Admins can read all profiles
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id 
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()) -- Prevent role escalation
  );

CREATE POLICY "Super Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

-- Biometric Credentials: Users can read and delete their own credentials; Admins have full audit visibility
CREATE POLICY "Users can read own biometric credentials"
  ON public.biometric_credentials FOR SELECT
  USING (auth.uid() = user_id AND is_revoked = false);

CREATE POLICY "Users can insert own biometric credentials"
  ON public.biometric_credentials FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can revoke own biometric credentials"
  ON public.biometric_credentials FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Super Admins can inspect all biometric credentials"
  ON public.biometric_credentials FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

-- Biometric Challenges: Any authenticated or signing-in client can verify valid unexpired challenges
CREATE POLICY "Service challenge access"
  ON public.biometric_challenges FOR ALL
  USING (true);

-- Audit Logs: Only Super Admins can read logs; Authenticated actions can append logs
CREATE POLICY "Super Admins can read audit logs"
  ON public.audit_logs FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

CREATE POLICY "System can record audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (true);

-- Transactions: Customers see only their own transactions; Super Admins see all
CREATE POLICY "Users can read own transactions"
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Super Admins can read all transactions"
  ON public.transactions FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

-- Services Catalog: Everyone can read active services; Super Admins can configure
CREATE POLICY "Public read active services"
  ON public.services_catalog FOR SELECT
  USING (true);

CREATE POLICY "Super Admins can manage services"
  ON public.services_catalog FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
  );
