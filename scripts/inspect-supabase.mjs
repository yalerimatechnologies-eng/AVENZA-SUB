import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// Read local .env
const envPath = path.resolve('.env');
let envVars = {};
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [k, ...v] = trimmed.split('=');
      envVars[k.trim()] = v.join('=').trim();
    }
  });
}

const SUPABASE_URL = envVars.VITE_SUPABASE_URL || 'https://lwwetqxpznxqawcyxjep.supabase.co';
const SUPABASE_KEY = envVars.VITE_SUPABASE_ANON_KEY || 'sb_publishable_BY2ZpZVDOmQB8nZgEjaTpw_DuJAFA9X';

console.log('========================================================');
console.log('     AVENZA — SUPABASE LIVE BACKEND PROBE (STAGE 3)     ');
console.log('========================================================');
console.log(`Target URL: ${SUPABASE_URL}`);
console.log(`Key Prefix: ${SUPABASE_KEY.substring(0, 16)}...`);
console.log('--------------------------------------------------------');

async function runInspection() {
  const results = {
    authReachable: false,
    restReachable: false,
    tablesFound: [],
    authSettings: null,
    errors: [],
  };

  // 1. Probe Auth endpoint
  try {
    const authRes = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_KEY }
    });
    if (authRes.ok || authRes.status === 200) {
      const authData = await authRes.json().catch(() => ({}));
      results.authReachable = true;
      results.authSettings = authData;
      console.log('✔ Auth Service Endpoint: REACHABLE (HTTP ' + authRes.status + ')');
    } else {
      console.log('⚠ Auth Service Endpoint returned HTTP ' + authRes.status);
    }
  } catch (err) {
    results.errors.push(`Auth check failed: ${err.message}`);
    console.log('✖ Auth Service: UNREACHABLE (' + err.message + ')');
  }

  // 2. Probe REST root API
  try {
    const restRes = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });
    console.log(`✔ REST API Root Endpoint: REACHABLE (HTTP ${restRes.status})`);
    results.restReachable = true;

    if (restRes.ok) {
      const openApiSpec = await restRes.json().catch(() => null);
      if (openApiSpec && openApiSpec.definitions) {
        results.tablesFound = Object.keys(openApiSpec.definitions);
      }
    }
  } catch (err) {
    results.errors.push(`REST check failed: ${err.message}`);
    console.log('✖ REST Service: UNREACHABLE (' + err.message + ')');
  }

  // 3. Probe common potential application tables via Supabase client
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const potentialTables = [
    'profiles',
    'users',
    'roles',
    'user_roles',
    'transactions',
    'services',
    'products',
    'wallets',
    'audit_logs',
    'categories'
  ];

  console.log('\n--- Checking Known Public Tables (Non-Destructive) ---');
  for (const table of potentialTables) {
    try {
      const { data, error, status } = await supabase.from(table).select('count', { count: 'exact', head: true });
      if (!error) {
        console.log(`✔ Table [${table}]: EXISTS (Status ${status})`);
        if (!results.tablesFound.includes(table)) results.tablesFound.push(table);
      } else if (status === 401 || status === 403) {
        console.log(`🔒 Table [${table}]: EXISTS with RLS active (Status ${status})`);
        if (!results.tablesFound.includes(table)) results.tablesFound.push(table);
      } else if (status === 404 || error.code === 'PGRST205' || error.message?.includes('not find')) {
        // Table does not exist in schema
      } else {
        console.log(`ℹ Table [${table}]: Status ${status} (${error.message})`);
      }
    } catch (e) {
      // Ignored
    }
  }

  console.log('\n========================================================');
  console.log('                  INSPECTION SUMMARY                    ');
  console.log('========================================================');
  console.log(`Backend Reachability: ${results.authReachable && results.restReachable ? 'FULL PASS' : 'PARTIAL'}`);
  console.log(`Identified Existing Tables: ${results.tablesFound.length > 0 ? results.tablesFound.join(', ') : 'None detected in public schema'}`);
  console.log('========================================================\n');
}

runInspection();
