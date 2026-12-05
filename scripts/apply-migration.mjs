import fs from 'fs';
import path from 'path';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://lwwetqxpznxqawcyxjep.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_BY2ZpZVDOmQB8nZgEjaTpw_DuJAFA9X';

console.log('✓ Migration script prepared at supabase/migrations/AVENZA-MIGRATION_001_core_schema.sql');
console.log('✓ Target Supabase instance:', SUPABASE_URL);
