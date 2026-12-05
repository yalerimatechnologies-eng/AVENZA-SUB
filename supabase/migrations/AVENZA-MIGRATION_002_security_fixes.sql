-- REVIEW AND TEST BEFORE APPLYING. Not applied automatically.

-- Admin check that does not recurse through RLS on profiles
CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'super_admin')
    AND coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

DROP POLICY IF EXISTS "Super Admins can view all profiles" ON public.profiles;
CREATE POLICY "Super Admins can view all profiles" ON public.profiles FOR SELECT USING (public.is_super_admin());

-- Without this, a user could edit their own wallet_balance or role
DROP POLICY IF EXISTS "Users can update own profile fields" ON public.profiles;
CREATE POLICY "Users can update own profile fields" ON public.profiles FOR UPDATE
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, phone, state, biometrics_enabled, updated_at) ON public.profiles TO authenticated;

-- Create profiles on the server with safe defaults
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, state)
  VALUES (NEW.id, NEW.email, coalesce(NEW.raw_user_meta_data ->> 'full_name', 'AVENZA Customer'),
          NEW.raw_user_meta_data ->> 'phone', coalesce(NEW.raw_user_meta_data ->> 'state', 'Lagos'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Challenges were readable and writable by anyone
DROP POLICY IF EXISTS "Service challenge access" ON public.biometric_challenges;
CREATE POLICY "Own challenges" ON public.biometric_challenges FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit entries must belong to the caller
DROP POLICY IF EXISTS "System can record audit logs" ON public.audit_logs;
CREATE POLICY "Own audit entries" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() = actor_id);
