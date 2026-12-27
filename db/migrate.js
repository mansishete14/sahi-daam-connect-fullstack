const fs = require('fs');
const path = require('path');
const db = require('./index');

async function runSqlFile(filename) {
  const filePath = path.join(__dirname, filename);
  const sql = fs.readFileSync(filePath, 'utf8');
  await db.query(sql);
  console.log(`Applied ${filename}`);
}

async function main() {
  const shouldSeed = process.argv.includes('--seed');
  try {
    await runSqlFile('schema.sql');
    if (shouldSeed) {
      await runSqlFile('seed.sql');
    }
    console.log('Database setup complete.');
  } catch (err) {
    console.error('Database migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

main();
