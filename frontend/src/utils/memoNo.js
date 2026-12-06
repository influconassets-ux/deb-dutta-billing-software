// Memo number sequence.
//
// Format: M/478/DEC/2026
//   M     - fixed alphabet prefix, always the same
//   478   - the bill's serial number within that calendar year
//   DEC   - month the bill was made in
//   2026  - the year
//
// The serial continues from the highest number already present in the ledger
// for that year, so a new bill always follows the last ledger entry instead of
// being derived from a record count (which would repeat numbers after a
// deletion, or clash with numbers imported from the old books).

export const MEMO_PREFIX = 'M';

export const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Pull the pieces out of a memo no. Understands the current
// "M/478/DEC/2026" form and the older "03/01/FEB/2026" form, where the first
// segment - not the second - carried the yearly serial.
export const parseMemoNo = (memoNo) => {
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

// The serial as it should read on a bill / in a file name, e.g. "478".
export const memoSerialText = (memoNo) => {
  const parsed = parseMemoNo(memoNo);
  if (!parsed) return '';
  return parsed.serialText || '';
};

export const formatMemoNo = (serial, monthName, year) =>
  `${MEMO_PREFIX}/${String(serial).padStart(2, '0')}/${monthName}/${year}`;

// Highest serial already used in the ledger for the given year.
export const lastMemoSerialForYear = (ledger, year) => {
  if (!Array.isArray(ledger)) return 0;
  let highest = 0;
  ledger.forEach((bill) => {
    if (!bill) return;
    const parsed = parseMemoNo(bill.memoNo);
    if (!parsed || parsed.serial === null) return;
    // Trust the memo's own year; fall back to the bill date when it is absent.
    const memoYear = parsed.year || (typeof bill.date === 'string' ? bill.date.split('-')[2] : '');
    if (String(memoYear) !== String(year)) return;
    if (parsed.serial > highest) highest = parsed.serial;
  });
  return highest;
};

// Next memo no for a bill dated DD-MM-YYYY, following on from the ledger.
export const nextMemoNo = (ledger, dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';

  const mm = parts[1];
  const yyyy = parts[2];
  const monthName = MONTH_NAMES[parseInt(mm, 10) - 1];
  if (!monthName) return '';

  return formatMemoNo(lastMemoSerialForYear(ledger, yyyy) + 1, monthName, yyyy);
};
