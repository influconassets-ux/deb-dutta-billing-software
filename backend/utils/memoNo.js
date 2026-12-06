// Memo number sequence - server side mirror of frontend/src/utils/memoNo.js.
//
// Format: M/478/DEC/2026
//   M = fixed alphabet prefix, 478 = serial for that year, DEC = month, 2026 = year.
// The serial follows on from the highest one already in the ledger for that
// year rather than from a record count.

const MEMO_PREFIX = 'M';

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Understands both "M/478/DEC/2026" and the older "03/01/FEB/2026" form.
const parseMemoNo = (memoNo) => {
  if (!memoNo || typeof memoNo !== 'string') return null;
  const parts = memoNo.trim().split('/');
  if (parts.length !== 4) return null;

  const first = parts[0].trim();
  const isPrefixed = !/^\d+$/.test(first);
  const serialRaw = (isPrefixed ? parts[1] : parts[0]).trim();
  const serial = parseInt(serialRaw, 10);

  return {
    prefix: isPrefixed ? first : '',
    serial: Number.isNaN(serial) ? null : serial,
    serialText: serialRaw,
    month: (parts[2] || '').trim().toUpperCase(),
    year: (parts[3] || '').trim()
  };
};

const formatMemoNo = (serial, monthName, year) =>
  `${MEMO_PREFIX}/${String(serial).padStart(2, '0')}/${monthName}/${year}`;

const lastMemoSerialForYear = (bills, year) => {
  if (!Array.isArray(bills)) return 0;
  let highest = 0;
  bills.forEach((bill) => {
    if (!bill) return;
    const parsed = parseMemoNo(bill.memoNo);
    if (!parsed || parsed.serial === null) return;
    const memoYear = parsed.year || (typeof bill.date === 'string' ? bill.date.split('-')[2] : '');
    if (String(memoYear) !== String(year)) return;
    if (parsed.serial > highest) highest = parsed.serial;
  });
  return highest;
};

const nextMemoNo = (bills, dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';

  const monthName = MONTH_NAMES[parseInt(parts[1], 10) - 1];
  if (!monthName) return '';

  return formatMemoNo(lastMemoSerialForYear(bills, parts[2]) + 1, monthName, parts[2]);
};

module.exports = { MEMO_PREFIX, MONTH_NAMES, parseMemoNo, formatMemoNo, lastMemoSerialForYear, nextMemoNo };
