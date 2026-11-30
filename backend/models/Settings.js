const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  advocateName: { type: String, default: 'Debdatta Saha' },
  designation: { type: String, default: 'Advocate' },
  court: { type: String, default: 'High Court at Calcutta' },
  briefedBy: { type: String, default: '' },
  bankName: { type: String, default: 'SBI' },
  branch: { type: String, default: 'High Court Branch' },
  accountNo: { type: String, default: '39223561227' },
  ifsc: { type: String, default: 'SBIN0014523' },
  micr: { type: String, default: '' },
  pan: { type: String, default: 'IMNPS3245C' },
  clerkName: { type: String, default: 'Sanat Kumar Halder' },
  clerkDesignation: { type: String, default: 'Clerk to' },
  clerkAdvocate: { type: String, default: 'Debdatta Saha' },
  clerkCourt: { type: String, default: 'High Court at Calcutta' },
  clerkPhone: { type: String, default: '9674282674' },
  clerkBankName: { type: String, default: 'SBI' },
  clerkBranch: { type: String, default: 'Krishnadevpur Mandirbazaar Branch' },
  clerkAccountNo: { type: String, default: '41029309589' },
  clerkIfsc: { type: String, default: 'SBIN0006666' },
  clerkMicr: { type: String, default: '' },
  clerkPan: { type: String, default: '' },
  // Printed in the footer under the "CHAMBER" heading.
  chamberAddress: { type: String, default: '6A, Kiran Sankar Roy Road, Kolkata - 700001, 3rd Floor, Right Side' },
  residence: { type: String, default: '' },
  phone: { type: String, default: '9830849231' },
  email: { type: String, default: 'debdattasaha98@gmail.com' },
  // Clerkage rate added automatically above the memo total.
  clerkagePercent: { type: Number, default: 10 },
  forgotPasswordPhone: { type: String, default: '+919830849231' },
  customAbbreviations: {
    type: [{
      abbr: { type: String, required: true },
      full: { type: String, required: true }
    }],
    default: []
  },
  hiddenBuiltinAbbreviations: {
    type: [String],
    default: []
  }
});

module.exports = mongoose.model('Settings', settingsSchema);
