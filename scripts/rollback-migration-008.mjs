import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';

const args = new Set(process.argv.slice(2));
const force = args.has('--force');
const dbArg = process.argv.slice(2).find((arg) => arg.startsWith('--db='));
let dbUrl = dbArg ? dbArg.slice('--db='.length) : undefined;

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
  console.log('Rolling back Migration 008: Removing Lucu (39) & Ramai (40)...');

  const refRes = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM survey_answer_impressions
    WHERE impression_id IN ('impression-39', 'impression-40');
  `);

  const refCount = refRes.rows[0].count;
  if (refCount > 0 && !force) {
    console.error(
      `✗ Rollback aborted: ${refCount} survey_answer_impressions row(s) already reference impression-39 or impression-40.`
    );
    console.error('  Pass --force only if you explicitly intend to delete those answer links too.');
    await pool.end();
    process.exit(1);
  }

  const sqlPath = path.join(process.cwd(), 'database', 'migrations', '008_rollback_lucu_ramai_impressions.sql');
  const sql = fs.readFileSync(sqlPath, 'utf-8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (refCount > 0 && force) {
      await client.query(`
        DELETE FROM survey_answer_impressions
        WHERE impression_id IN ('impression-39', 'impression-40');
      `);
    }
    await client.query(sql);
    await client.query('COMMIT');
    console.log('✓ Rollback Migration 008 completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const res = await pool.query('SELECT COUNT(*)::int AS count FROM impressions;');
  console.log(`Total impressions in database: ${res.rows[0].count}`);
  await pool.end();
}

main().catch(async (err) => {
  console.error('Rollback 008 failed:', err);
  await pool.end();
  process.exit(1);
});
