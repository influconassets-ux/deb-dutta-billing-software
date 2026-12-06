const express = require('express');
const router = express.Router();
const Bill = require('../models/Bill');
const { nextMemoNo } = require('../utils/memoNo');

// Generate Memo No - format M/478/DEC/2026, continuing the ledger's sequence
router.get('/generate-memo', async (req, res) => {
  try {
    const dateStr = req.query.date; // Expected format: DD-MM-YYYY
    if (!dateStr || dateStr.length !== 10) {
      return res.status(400).json({ message: 'Invalid date format. Expected DD-MM-YYYY' });
    }

    const yyyy = dateStr.split('-')[2];

    // Every bill of that year, so the new serial follows the last one issued.
    const billsThisYear = await Bill.find({ date: new RegExp(`-${yyyy}$`) }, 'memoNo date').lean();

    const memoNo = nextMemoNo(billsThisYear, dateStr);
    if (!memoNo) {
      return res.status(400).json({ message: 'Invalid date format. Expected DD-MM-YYYY' });
    }

    res.json({ memoNo });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all bills (ledger)
router.get('/', async (req, res) => {
  try {
    const bills = await Bill.find().sort({ createdAt: -1 }).lean();
    res.json(bills);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Helper to sanitize bill payload
const sanitizeBillBody = (body) => {
  const data = { ...body };
  if (data.nilTotal !== undefined) data.nilTotal = data.nilTotal === true || data.nilTotal === 'true';
  if (Array.isArray(data.items)) {
    data.items = data.items.map(item => {
      let fees = item.fees;
      if (fees !== undefined && fees !== null && fees !== '') {
        fees = Number(String(fees).replace(/,/g, '').trim());
        if (isNaN(fees)) fees = 0;
      } else {
        fees = 0;
      }
      // "NIL" typed in the fees box is stored as 0, so keep the NIL marker on gm
      const feesIsNil = typeof item.fees === 'string' && item.fees.trim().toLowerCase() === 'nil';
      const gm = feesIsNil ? 'NIL' : (item.gm || '');
      // Admin-only actual value (never printed)
      let actualFees = item.actualFees;
      if (actualFees === undefined || actualFees === null || String(actualFees).trim() === '') {
        actualFees = undefined;
      } else {
        actualFees = Number(String(actualFees).replace(/,/g, '').trim());
        if (isNaN(actualFees)) actualFees = undefined;
      }
      const actualGm = item.actualGm !== undefined && item.actualGm !== null ? String(item.actualGm).trim() : '';
      return {
        nature: item.nature || '',
        gm,
        fees: fees,
        ...(actualGm ? { actualGm } : {}),
        ...(actualFees !== undefined ? { actualFees } : {}),
        itemType: item.itemType === 'remarks' ? 'remarks' : 'item'
      };
    });
  }
  return data;
};

// Create a new bill
router.post('/', async (req, res) => {
  const cleanBody = sanitizeBillBody(req.body);
  const bill = new Bill(cleanBody);
  try {
    const newBill = await bill.save();
    res.status(201).json(newBill);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update a bill
router.put('/:id', async (req, res) => {
  try {
    const cleanBody = sanitizeBillBody(req.body);
    const updatedBill = await Bill.findByIdAndUpdate(req.params.id, cleanBody, { new: true });
    res.json(updatedBill);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete a bill (Optional, but good for completeness)
router.delete('/:id', async (req, res) => {
  try {
    await Bill.findByIdAndDelete(req.params.id);
    res.json({ message: 'Bill deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Clear all bills (Equivalent to clearLedger)
router.delete('/', async (req, res) => {
  try {
    await Bill.deleteMany({});
    res.json({ message: 'All bills deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
