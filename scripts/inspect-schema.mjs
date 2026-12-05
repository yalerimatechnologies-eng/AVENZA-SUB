import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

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

const client = createClient(SUPABASE_URL, SUPABASE_KEY);

const tables = [
  'roles',
  'user_roles',
  'profiles',
  'users',
  'categories',
  'services',
  'products',
  'wallets',
  'transactions',
  'audit_logs'
];

async function inspectSchema() {
  console.log('========================================================');
  console.log('      AVENZA LIVE SCHEMA & DATA STRUCTURE AUDIT        ');
  console.log('========================================================\n');

  for (const table of tables) {
    try {
      const { data, error, status } = await client
        .from(table)
        .select('*')
        .limit(3);

      if (error) {
        console.log(`[${table}]: Status ${status} | Error: ${error.message} (${error.code})`);
      } else {
        const count = data ? data.length : 0;
        const columns = count > 0 ? Object.keys(data[0]) : [];
        console.log(`[${table}]: OK (Status ${status})`);
        console.log(`  Row count sampled: ${count}`);
        if (columns.length > 0) {
          console.log(`  Columns detected: ${columns.join(', ')}`);
          console.log(`  Sample data: ${JSON.stringify(data[0])}`);
        } else {
          console.log(`  Columns: Table is empty (0 rows returned to anon key).`);
        }
      }
    } catch (e) {
      console.log(`[${table}]: Exception ${e.message}`);
    }
    console.log('--------------------------------------------------------');
  }
}

inspectSchema();
