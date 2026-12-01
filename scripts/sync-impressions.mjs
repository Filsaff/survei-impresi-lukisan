import fs from 'fs';
import { Pool } from 'pg';

const envContent = fs.readFileSync('.env.local', 'utf-8');
let dbUrl = '';
for (const line of envContent.split('\n')) {
  const idx = line.indexOf('=');
  if (idx > -1 && line.slice(0, idx).trim() === 'DATABASE_URL') {
    dbUrl = line.slice(idx + 1).trim();
    if ((dbUrl.startsWith('"') && dbUrl.endsWith('"')) || (dbUrl.startsWith("'") && dbUrl.endsWith("'"))) {
      dbUrl = dbUrl.slice(1, -1);
    }
  }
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

const impressions = [
  ['impression-1', 'Tenang'],
  ['impression-2', 'Membara'],
  ['impression-3', 'Bingung'],
  ['impression-4', 'Melankolis'],
  ['impression-5', 'Malu'],
  ['impression-6', 'Kejam'],
  ['impression-7', 'Marah'],
  ['impression-8', 'Suci'],
  ['impression-9', 'Cemburu'],
  ['impression-10', 'Sedih'],
  ['impression-11', 'Ikhlas'],
  ['impression-12', 'Misterius'],
  ['impression-13', 'Sopan'],
  ['impression-14', 'Angkuh'],
  ['impression-15', 'Cinta'],
  ['impression-16', 'Indah'],
  ['impression-17', 'Segan'],
  ['impression-18', 'Menjijikkan'],
  ['impression-19', 'Romantis'],
  ['impression-20', 'Nekad'],
  ['impression-21', 'Sabar'],
  ['impression-22', 'Sensual'],
  ['impression-23', 'Menakutkan'],
  ['impression-24', 'Resah'],
  ['impression-25', 'Letih'],
  ['impression-26', 'Sepi'],
  ['impression-27', 'Gembira'],
  ['impression-28', 'Penuh Harapan'],
  ['impression-29', 'Heroik'],
  ['impression-30', 'Spiritual'],
  ['impression-31', 'Berwibawa'],
  ['impression-32', 'Anggun'],
  ['impression-33', 'Elegan'],
  ['impression-34', 'Megah'],
  ['impression-35', 'Berani'],
  ['impression-36', 'Mencolok'],
  ['impression-37', 'Bagai Mimpi'],
  ['impression-38', 'Mempesona'],
  ['impression-39', 'Lucu'],
  ['impression-40', 'Ramai'],
];

async function sync() {
  console.log('--- Syncing Impressions in PostgreSQL ---');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const [id, name] of impressions) {
      await client.query(
        `INSERT INTO impressions (id, name) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
        [id, name]
      );
    }

    await client.query('COMMIT');
    console.log(`✓ Successfully synced ${impressions.length} impressions.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error syncing impressions:', err);
    process.exit(1);
  } finally {
    client.release();
  }

  const res = await pool.query(`
    SELECT id, name 
    FROM impressions 
    ORDER BY CAST(SUBSTRING(id FROM '([0-9]+)') AS INTEGER) ASC
  `);
  console.log(`Current impressions in DB count: ${res.rows.length}`);
  console.log('First 5:', res.rows.slice(0, 5));
  console.log('Last 5:', res.rows.slice(-5));

  await pool.end();
}

sync().catch(err => {
  console.error('Sync failed:', err);
  process.exit(1);
});
