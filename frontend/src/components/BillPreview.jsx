import React, { useRef } from 'react';
import { getBillTotals, isNilValue } from '../utils/billTotals';
import { toTitleCase, splitCaseName } from '../utils/caseHelper';

const renderCaseName = (caseName) => {
  if (!caseName) return '';
  const titleCased = toTitleCase(caseName);
  const split = splitCaseName(titleCased);
  if (split) {
    return (
      <>
        {split.p1}
        <br />Vs<br />
        {split.p2}
      </>
    );
  }
  return titleCased;
};

const splitTextIntoLines = (text, maxChars = 45) => {
  if (!text) return [];
  const rawParagraphs = text.split('\n');
  const result = [];

  rawParagraphs.forEach(para => {
    let current = para.trim();
    if (!current) return;

    while (current.length > maxChars) {
      const slice = current.substring(0, maxChars + 1);

      // 1. Look for comma near the end of slice
      let splitAt = slice.lastIndexOf(',');
      if (splitAt > 18) {
        splitAt = splitAt + 1; // Include the comma on this line
      } else {
        // 2. Look for slash " / "
        splitAt = slice.lastIndexOf('/');
        if (splitAt > 18) {
          splitAt = splitAt + 1;
        } else {
          // 3. Look for space
          splitAt = slice.lastIndexOf(' ');
          if (splitAt <= 12) {
            const nextSpace = current.indexOf(' ', maxChars);
            if (nextSpace !== -1 && nextSpace <= maxChars + 15) {
              splitAt = nextSpace;
            } else {
              splitAt = maxChars;
            }
          }
        }
      }

      const chunk = current.substring(0, splitAt).trim();
      if (chunk) result.push(chunk);
      current = current.substring(splitAt).trim();
    }

    if (current) {
      result.push(current);
    }
  });

  return result;
};

const renderWrappedLines = (text, maxChars = 45) => {
  if (!text || !text.trim()) return '';
  const lines = splitTextIntoLines(text, maxChars);
  return lines.map((line, idx) => (
    <React.Fragment key={idx}>
      {idx > 0 && <br />}
      {line}
    </React.Fragment>
  ));
};

// Reads edited text back out of a data-field tagged element, collapsing any
// line breaks the browser inserted while the user typed into contentEditable.
// Returns null when the field is not printed on this layout, so the caller can
// keep the stored value instead of overwriting it with an empty string.
const readField = (root, field, { preserveNewlines = false } = {}) => {
  const el = root.querySelector(`[data-field="${field}"]`);
  if (!el) return null;
  const text = el.innerText || '';
  return (preserveNewlines ? text : text.replace(/\s*\n+\s*/g, ' ')).trim();
};

export default function BillPreview({ settings, bill, onFieldClick = null, onSave = null }) {
  const containerRef = useRef(null);

  const handleBlurSave = async () => {
    if (!onSave) return;
    const root = containerRef.current;
    if (!root) return;

    const natureEls = root.querySelectorAll('[data-field="item-nature"]');
    const feesEls = root.querySelectorAll('[data-field="item-fees"]');
    const items = Array.from(natureEls).map((el, i) => {
      const feesText = feesEls[i] ? (feesEls[i].innerText || '') : '';
      const feesNum = Number(feesText.replace(/[^\d.]/g, ''));
      // Merge onto the original item so fields that aren't printed (itemType, GM,
      // admin-only actual GM/fees) survive an inline edit.
      return {
        ...(bill.items[i] || {}),
        nature: (el.innerText || '').trim(),
        fees: isNaN(feesNum) ? 0 : feesNum
      };
    });

    // Only overwrite a field when it is actually printed on this layout.
    const edited = {};
    const assign = (key, value) => { if (value !== null) edited[key] = value; };
    assign('briefedBy', readField(root, 'briefedBy', { preserveNewlines: true }));
    assign('date', readField(root, 'date'));
    assign('memoNo', readField(root, 'memoNo'));
    assign('courtName', readField(root, 'courtName'));
    assign('caseName', readField(root, 'caseName'));
    assign('caseNumber', readField(root, 'caseNumber'));

    await onSave({
      ...bill,
      ...edited,
      items: items.length > 0 ? items : bill.items
    });
  };

  // Interactive click-to-edit helper
  const interactiveProps = (fieldKey, title) => {
    if (!onFieldClick) return {};
    return {
      onClick: (e) => {
        e.stopPropagation();
        onFieldClick(fieldKey);
      },
      title: `Click to edit ${title} in form`,
      className: 'interactive-preview-field',
      onMouseEnter: (e) => {
        e.currentTarget.style.backgroundColor = 'rgba(212, 175, 55, 0.15)';
        e.currentTarget.style.outline = '1px dashed #D4AF37';
      },
      onMouseLeave: (e) => {
        e.currentTarget.style.backgroundColor = 'transparent';
        e.currentTarget.style.outline = 'none';
      }
    };
  };

  const { total, itemsTotal, clerkage, clerkagePercent, isNil: allNil } = getBillTotals(bill);

  const itemCount = bill.items.length || 0;

  const headerMargin = '10px';
  const tableMargin = '15px';
  const bottomMargin = '15px';
  const rowPadding = '12px 8px';
  const rowSpanPadding = '10px';
  const clerkMarginTop = '10px';

  // Only minimize the table dynamically to prevent structure breaks
  let tableZoom = 1;
  if (itemCount >= 6) {
    tableZoom = 0.75;
  } else if (itemCount >= 4) {
    tableZoom = 0.85;
  } else if (itemCount >= 2) {
    tableZoom = 0.92;
  }

  const cellBorders = { borderLeft: '1px solid black', borderRight: '1px solid black' };
  const bankLine = [settings.bankName, settings.branch].filter(Boolean).join(', ');
  const clerkBankLine = [settings.clerkBankName, settings.clerkBranch].filter(Boolean).join(', ');
  const chamberAddress = settings.chamberAddress || settings.residence;

  return (
    <>
      <style>
        {`
          .bill-paper, .bill-paper * {
            font-family: "Bookman Old Style", Georgia, serif;
            font-variant-numeric: lining-nums;
            line-height: 1.15;
            text-transform: capitalize;
          }
          @media print {
            @page {
              size: A4 portrait;
              margin: 0;
            }
            body, html {
              margin: 0 !important;
              padding: 0 !important;
              height: 100% !important;
              -webkit-print-color-adjust: exact;
            }
            .bill-paper {
              width: 210mm !important;
              height: 282mm !important;
              max-height: 282mm !important;
              min-height: 282mm !important;
              padding: 1cm 2cm 0.8cm 2cm !important;
              box-sizing: border-box !important;
              margin: 0 auto !important;
              box-shadow: none !important;
              page-break-inside: avoid !important;
              page-break-after: avoid !important;
              overflow: visible !important;
            }
          }
        `}
      </style>
      <div
        ref={containerRef}
        id={`bill-content-${bill._id || bill.id}`}
        className="bill-paper"
        contentEditable={true}
        suppressContentEditableWarning={true}
        onBlur={handleBlurSave}
        style={{
          padding: `1.2cm 2.2cm 1cm 2.2cm`,
          backgroundColor: 'white',
          color: 'black',
          width: '210mm',
          minWidth: '210mm',
          maxWidth: '210mm',
          height: '282mm', /* Leaves full margin for browser print header/footer margins */
          margin: '0 auto',
          position: 'relative',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          caretColor: 'black',
          cursor: 'default',
          outline: 'none'
        }}
      >
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: headerMargin, fontFamily: '"Times New Roman", Times, serif' }}>
          <div style={{ fontSize: '22pt', marginBottom: '3pt', color: 'black', fontWeight: 'normal' }}>
            {toTitleCase(settings.advocateName)}
          </div>
          <div style={{ fontSize: '15pt', marginBottom: '3pt', color: 'black', fontWeight: 'normal' }}>
            {toTitleCase(settings.designation)}
          </div>
          <div style={{ fontSize: '17pt', color: 'black', fontWeight: 'normal' }}>
            {toTitleCase(settings.court)}
          </div>
        </div>

        {/* Thin Horizontal Line */}
        <div style={{ borderBottom: '1px solid black', marginBottom: '12px', width: '100%' }} />

        {/* Briefed by */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px', marginBottom: '12px', fontSize: '12.5pt' }}>
          <div {...interactiveProps('briefedBy', 'Briefed by')} style={{ display: 'flex', padding: '2px 4px', borderRadius: '4px' }}>
            <span style={{ whiteSpace: 'nowrap' }}>Briefed by:</span>
            <span
              data-field="briefedBy"
              style={{ marginLeft: '10px', whiteSpace: 'pre-line', textAlign: 'left' }}
            >
              {toTitleCase(bill.briefedBy)}
            </span>
          </div>
        </div>

        {/* Title */}
        <div style={{ textAlign: 'center', marginBottom: '14px' }}>
          <span style={{
            fontSize: '13pt',
            fontFamily: '"Times New Roman", Times, serif',
            fontWeight: '900',
            WebkitTextStroke: '0.3px black',
            letterSpacing: '8px',
            wordSpacing: '30px',
            borderBottom: '2px solid black',
            paddingBottom: '3px',
            // letter-spacing leaves a trailing gap after the final "S"; the matching
            // left padding puts the glyphs (and the underline) optically centred.
            paddingLeft: '8px',
            paddingRight: '0',
            display: 'inline-block',
            whiteSpace: 'nowrap'
          }}>
            MEMORANDUM OF FEES
          </span>
        </div>

        {/* Date (left) and Memo no. (right) on one line */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: headerMargin, fontSize: '12pt' }}>
          <span {...interactiveProps('date', 'Date')} style={{ display: 'inline-block', padding: '2px 4px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
            <span style={{ paddingRight: '5px' }}>Date:</span>
            <span data-field="date">{bill.date}</span>
          </span>
          <span {...interactiveProps('memoNo', 'Memo No.')} style={{ display: 'inline-block', padding: '2px 4px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
            <span style={{ paddingRight: '5px' }}>Memo no.</span>
            <span data-field="memoNo">{bill.memoNo}</span>
          </span>
        </div>

        {/* Table Section */}
        <div style={{ marginBottom: tableMargin, display: 'flex', justifyContent: 'center', flexGrow: 1, minHeight: 0 }}>
          <table style={{ zoom: tableZoom, width: '100%', borderCollapse: 'collapse', textAlign: 'center', border: '1px solid black', fontSize: '12pt', height: '100%' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid black', padding: '8px', fontWeight: 'normal', width: '45%' }}>Name of the Case</th>
                <th style={{ border: '1px solid black', padding: '8px', fontWeight: 'normal', width: '32%' }}>Nature of Brief</th>
                <th style={{ border: '1px solid black', padding: '8px', fontWeight: 'normal', width: '23%' }}>Fees<br />(Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.length > 0 ? (
                <>
                  {bill.items.map((item, index) => (
                    <tr key={index}>
                      {index === 0 && (
                        <td
                          {...interactiveProps('caseName', 'Case Name & Parties')}
                          rowSpan={bill.items.length + 1}
                          style={{ ...cellBorders, padding: rowSpanPadding, verticalAlign: 'middle', whiteSpace: 'pre-line', textAlign: 'center' }}
                        >
                          {bill.courtName && bill.courtName.trim() && (
                            <>
                              <span data-field="courtName">{toTitleCase(bill.courtName.trim())}</span>
                              <br />
                            </>
                          )}
                          <span data-field="caseName">{renderCaseName(bill.caseName)}</span>
                          {bill.caseNumber && (
                            <>
                              <br />
                              <span data-field="caseNumber">{bill.caseNumber}</span>
                            </>
                          )}
                        </td>
                      )}
                      <td {...interactiveProps('items', 'Ledger Items')} style={{ ...cellBorders, padding: rowPadding, verticalAlign: 'top', textAlign: 'center', fontStyle: item.itemType === 'remarks' ? 'italic' : 'normal' }}>
                        <span data-field="item-nature">{renderWrappedLines(toTitleCase(item.nature), 28)}</span>
                      </td>
                      <td {...interactiveProps('items', 'Ledger Items')} style={{ ...cellBorders, padding: rowPadding, verticalAlign: 'top', textAlign: 'center' }}>
                        <span data-field="item-fees">{item.itemType === 'remarks' ? '' : (isNilValue(item.gm) || isNilValue(item.fees) ? 'NIL' : (item.fees ? `${item.fees}/-` : ''))}</span>
                      </td>
                    </tr>
                  ))}

                  {/* Clerkage, then a spring spacer so the table always fills the page */}
                  <tr style={{ height: '100%' }}>
                    <td style={{ ...cellBorders, padding: rowPadding, verticalAlign: 'bottom', textAlign: 'center' }}>
                      {clerkage > 0 ? `Clerkage ${clerkagePercent}%` : ''}
                    </td>
                    <td style={{ ...cellBorders, padding: rowPadding, verticalAlign: 'bottom', textAlign: 'center' }}>
                      {clerkage > 0 ? `${clerkage}/-` : ''}
                    </td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td colSpan="3" {...interactiveProps('items', 'Ledger Items')} style={{ border: '1px solid black', padding: '15px' }}>No items added (Click to add)</td>
                </tr>
              )}

              {/* Total Row */}
              <tr>
                <td style={{ border: '1px solid black', padding: '8px', textAlign: 'center' }}>Total</td>
                <td style={{ border: '1px solid black', padding: '8px' }}></td>
                <td style={{ border: '1px solid black', padding: '8px', textAlign: 'center' }}>
                  {total > 0 ? `Rs.${total}/-` : (allNil ? 'NIL' : '')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Bottom section: Bank details and Clerk info */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 'auto', marginBottom: bottomMargin, fontSize: '10pt' }}>

          {/* Bank Details Box */}
          <div style={{ border: '1px solid black', padding: '12px 26px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12.5pt', fontFamily: '"Bookman Old Style", Georgia, serif', fontWeight: '600', color: 'black', minWidth: '320px' }}>
            <div style={{ textDecoration: 'underline', marginBottom: '2px', fontWeight: 'bold' }}>BANK DETAILS</div>
            <div style={{ textTransform: 'uppercase' }}>{settings.advocateName}</div>
            <div style={{ textTransform: 'uppercase' }}>{bankLine}</div>
            <div style={{ textTransform: 'uppercase' }}>S/B A/C No. <span style={{ fontFamily: '"Times New Roman", Times, serif', fontWeight: '600' }}>{settings.accountNo}</span></div>
            <div style={{ textTransform: 'uppercase' }}>IFS Code-<span style={{ fontFamily: '"Times New Roman", Times, serif', fontWeight: '600' }}>{settings.ifsc}</span></div>
            {settings.micr && (
              <div style={{ textTransform: 'uppercase' }}>MICR No. <span style={{ fontFamily: '"Times New Roman", Times, serif', fontWeight: '600' }}>{settings.micr}</span></div>
            )}
            <div>PAN No. <span style={{ textTransform: 'uppercase', fontFamily: '"Times New Roman", Times, serif', fontWeight: '600' }}>{settings.pan}</span></div>
          </div>

          {/* Clerk Details */}
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '1px', fontFamily: '"Times New Roman", Times, serif', fontSize: '11pt', color: 'black', whiteSpace: 'nowrap', marginTop: clerkMarginTop }}>
            {/* Signature image removed; this keeps blank space to sign by hand.
                To print a signature again, put the file at public/sign.png and
                replace this spacer with:
                <img src="/sign.png" alt="Signature" style={{ height: '46px', objectFit: 'contain', marginRight: '6px' }} /> */}
            <div style={{ height: '46px' }} />
            <div style={{ fontWeight: 'bold', fontSize: '12pt', fontFamily: 'Georgia, serif' }}>{settings.clerkName}</div>
            {settings.clerkPhone && <div>Mobile No. {settings.clerkPhone}</div>}
            <div style={{ fontStyle: 'italic', marginBottom: '2px' }}>{settings.clerkDesignation}</div>
            <div style={{ fontWeight: 'bold', fontSize: '12.5pt' }}>{settings.clerkAdvocate || settings.advocateName}</div>
            <div>{settings.designation}</div>
            <div style={{ marginBottom: '2px' }}>{settings.clerkCourt || settings.court}</div>
            {clerkBankLine && <div>{clerkBankLine}</div>}
            {settings.clerkAccountNo && <div>{settings.clerkBankName} A/c no.{settings.clerkAccountNo}</div>}
            {settings.clerkIfsc && <div style={{ textTransform: 'uppercase' }}>IFSC: {settings.clerkIfsc}</div>}
          </div>
        </div>

        {/* Chamber Section */}
        <div style={{ width: '100%', borderTop: '1.5px solid black', paddingTop: '5px', textAlign: 'center', fontSize: '11.5pt', color: 'black', lineHeight: '1.35', pageBreakInside: 'avoid' }}>
          <div style={{ textTransform: 'uppercase', letterSpacing: '1px' }}>Chamber</div>
          <div>{chamberAddress}</div>
          <div>
            Email : <span style={{ textTransform: 'lowercase' }}>{settings.email}</span>; Ph : {settings.phone}
          </div>
        </div>

        </div>
      </div>
    </>
  );
}
