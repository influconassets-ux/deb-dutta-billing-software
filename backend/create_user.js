// Create or reset the login account.
//
//   node create_user.js                                  -> uses the defaults below
//   node create_user.js <email> <password>               -> custom credentials
//   node create_user.js <email> <password> --reset       -> overwrite an existing account's password
//
// Passwords are stored bcrypt-hashed, never in plain text.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

const DEFAULT_EMAIL = 'debdatta@admin.com';
const DEFAULT_PASSWORD = 'Debdatta@2026';

(async () => {
  const args = process.argv.slice(2).filter(a => a !== '--reset');
  const reset = process.argv.includes('--reset');
  const email = (args[0] || DEFAULT_EMAIL).toLowerCase().trim();
  const password = args[1] || DEFAULT_PASSWORD;

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/billing';
  await mongoose.connect(uri);
  console.log('Connected to DB');

  const hashed = await bcrypt.hash(password, await bcrypt.genSalt(10));
  const existing = await User.findOne({ email });

  if (existing && !reset) {
    console.log(`User already exists: ${email}`);
    console.log('Re-run with --reset to overwrite its password.');
  } else if (existing) {
    existing.password = hashed;
    await existing.save();
    console.log(`Password reset for: ${email} / ${password}`);
  } else {
    await User.create({ email, password: hashed });
    console.log(`User created: ${email} / ${password}`);
  }

  console.log('\nLog in with the details above, then change the password from Settings > Reset Password.');
  await mongoose.disconnect();
})().catch(err => {
  console.error('Failed:', err.message);
  process.exit(1);
});
