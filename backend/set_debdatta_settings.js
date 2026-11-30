// One-off: point the stored Settings document at Debdatta Saha's details.
//
// Schema defaults only apply when a Settings document is created, so a database
// that already holds the previous advocate's details needs this update.
//
//   node set_debdatta_settings.js
//
// Pass --dry to print the changes without writing them.
require('dotenv').config();
const mongoose = require('mongoose');
const Settings = require('./models/Settings');

const DETAILS = {
  advocateName: 'Debdatta Saha',
  designation: 'Advocate',
  court: 'High Court at Calcutta',

  bankName: 'SBI',
  branch: 'High Court Branch',
  accountNo: '39223561227',
  ifsc: 'SBIN0014523',
  micr: '',
  pan: 'IMNPS3245C',

  clerkName: 'Sanat Kumar Halder',
  clerkDesignation: 'Clerk to',
  clerkAdvocate: 'Debdatta Saha',
  clerkCourt: 'High Court at Calcutta',
  clerkPhone: '9674282674',
  clerkBankName: 'SBI',
  clerkBranch: 'Krishnadevpur Mandirbazaar Branch',
  clerkAccountNo: '41029309589',
  clerkIfsc: 'SBIN0006666',
  clerkMicr: '',
  clerkPan: '',

  chamberAddress: '6A, Kiran Sankar Roy Road, Kolkata - 700001, 3rd Floor, Right Side',
  residence: '',
  phone: '9830849231',
  email: 'debdattasaha98@gmail.com',
  clerkagePercent: 10
};

(async () => {
  const dry = process.argv.includes('--dry');
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/billing';
  await mongoose.connect(uri);

  const current = await Settings.findOne();
  if (!current) {
    console.log('No Settings document found; creating one.');
    if (!dry) await Settings.create(DETAILS);
    console.log(dry ? '(dry run, nothing written)' : 'Created.');
    await mongoose.disconnect();
    return;
  }

  const changes = Object.entries(DETAILS)
    .filter(([key, value]) => String(current[key] ?? '') !== String(value))
    .map(([key, value]) => `  ${key}: ${JSON.stringify(current[key] ?? '')} -> ${JSON.stringify(value)}`);

  if (changes.length === 0) {
    console.log('Settings already match. Nothing to do.');
  } else {
    console.log(`${changes.length} field(s) to update:`);
    console.log(changes.join('\n'));
    if (!dry) {
      Object.assign(current, DETAILS);
      await current.save();
      console.log('Saved.');
    } else {
      console.log('(dry run, nothing written)');
    }
  }

  await mongoose.disconnect();
})().catch(err => {
  console.error('Failed:', err.message);
  process.exit(1);
});
