const bcrypt = require('bcryptjs');
const db = require('./index');

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_NAME || 'System Admin';

  if (!email || !password) {
    console.error(
      'Usage: set ADMIN_EMAIL, ADMIN_PASSWORD (min 8 chars), and optional ADMIN_NAME, then run npm run bootstrap:admin',
    );
    process.exitCode = 1;
    return;
  }

  if (password.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters long.');
    process.exitCode = 1;
    return;
  }

  try {
    const hash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO staff_users (email, password_hash, full_name, role, centre_id)
       VALUES (lower($1), $2, $3, 'admin', NULL)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         full_name = EXCLUDED.full_name,
         role = 'admin',
         centre_id = NULL,
         is_active = true
       RETURNING id, email, full_name, role`,
      [email.trim(), hash, fullName.trim()],
    );
    console.log('Admin account ready:', result.rows[0]);
  } catch (err) {
    console.error('Failed to bootstrap admin:', err.message);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

main();
