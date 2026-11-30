// Set the ledger password and the edit PIN directly.
//
// In the app these can only be changed through the Firebase OTP reset flow, so
// without Firebase configured there is no way to set them for the first time.
// This script writes them straight to the user record.
//
//   node set_passwords.js                              -> uses the defaults below
//   node set_passwords.js <ledgerPassword> <editPin>   -> custom values
//
// Both are stored bcrypt-hashed, never in plain text.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

const DEFAULT_LEDGER_PASSWORD = 'Ledger@2026';
const DEFAULT_EDIT_PIN = '4321';

(async () => {
  const ledgerPassword = process.argv[2] || DEFAULT_LEDGER_PASSWORD;
  const editPin = process.argv[3] || DEFAULT_EDIT_PIN;

  if (!/^\d{4,6}$/.test(editPin)) {
    console.error('Edit PIN must be 4 to 6 digits.');
    process.exit(1);
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/billing';
  await mongoose.connect(uri);

  const user = await User.findOne();
  if (!user) {
    console.error('No user found. Run: node create_user.js');
    process.exit(1);
  }

  user.ledgerPassword = await bcrypt.hash(ledgerPassword, await bcrypt.genSalt(10));
  user.editPin = await bcrypt.hash(editPin, await bcrypt.genSalt(10));
  await user.save();

  console.log(`Account   : ${user.email}`);
  console.log(`Ledger    : ${ledgerPassword}`);
  console.log(`Edit PIN  : ${editPin}`);
  console.log('\nChange them later from Settings > Reset Password (needs Firebase OTP).');

  await mongoose.disconnect();
})().catch(err => {
  console.error('Failed:', err.message);
  process.exit(1);
});
