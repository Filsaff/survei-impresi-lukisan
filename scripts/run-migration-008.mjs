import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, '').split('=');
    return [k, v];
  })
);

let dbUrl = args.db;
if (!dbUrl && fs.existsSync('.env.local')) {
  const envContent = fs.readFileSync('.env.local', 'utf-8');
  for (const line of envContent.split('\n')) {
    const idx = line.indexOf('=');
    if (idx > -1 && line.slice(0, idx).trim() === 'DATABASE_URL') {
      dbUrl = line.slice(idx + 1).trim();
      if ((dbUrl.startsWith('"') && dbUrl.endsWith('"')) || (dbUrl.startsWith("'") && dbUrl.endsWith("'"))) {
        dbUrl = dbUrl.slice(1, -1);
      }
    }
  }
}

if (!dbUrl) {
  console.error('Error: DATABASE_URL not found in .env.local or --db flag.');
  process.exit(1);
}

const isSsl =
  dbUrl.includes('rds.amazonaws.com') ||
  dbUrl.includes('supabase') ||
  dbUrl.includes('sslmode=require');
const cleanDbUrl = dbUrl.replace(/[?&]sslmode=[^&]+/g, '').replace(/\?$/, '');

const pool = new Pool({
  connectionString: cleanDbUrl,
  ssl: isSsl ? { rejectUnauthorized: false } : undefined,
});

async function main() {
  console.log('Running Migration 008: Add Lucu (39) & Ramai (40)...');
  const sqlPath = path.join(process.cwd(), 'database', 'migrations', '008_add_lucu_ramai_impressions.sql');
  const sql = fs.readFileSync(sqlPath, 'utf-8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('✓ Migration 008 applied successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const res = await pool.query(`
    SELECT id, name
    FROM impressions
    ORDER BY (regexp_replace(id, '[^0-9]', '', 'g'))::int ASC;
  `);

  console.log(`Total impressions in database: ${res.rows.length}`);
  console.log('Last 4 impressions:', res.rows.slice(-4));
  await pool.end();
}

main().catch(async (err) => {
  console.error('Migration 008 failed:', err);
  await pool.end();
  process.exit(1);
});
