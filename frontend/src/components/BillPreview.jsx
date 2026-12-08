import React, { useRef, useLayoutEffect } from 'react';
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

// --------------------------------------------------------------------------
// Fit-to-page
//
// The sheet is a fixed A4 box (210mm x 282mm). How much room the text actually
// needs inside that box depends on the fonts the machine has installed: a PC
// without "Bookman Old Style" falls back to Georgia, whose glyphs are wider and
// taller, so blocks that just fit on one machine spill over on another - which
// is why a saved bill came out with the bank box and the clerk block printed on
// top of each other on the client's computer while it looked fine here.
//
// Instead of assuming every machine has the same fonts, we measure the content
// once it is laid out and, if it needs more room than the page has, give it
// exactly the room it asked for and scale the whole block back down to fit.
// Proportions, alignment and spacing are preserved; only the overall size
// changes, and only on machines that actually need it.
// --------------------------------------------------------------------------
function useFitToPage(contentRef, deps) {
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return undefined;

    let frame = null;
    let cancelled = false;

    const reset = () => {
      content.style.transform = 'none';
      content.style.transformOrigin = 'top left';
      content.style.height = '';
      content.style.width = '100%';
      content.style.flexGrow = '1';
      content.style.marginBottom = '0px';
    };

    const fit = () => {
      if (cancelled || !content.isConnected) return;
      reset();

      // clientHeight/clientWidth = the room the page gives us.
      // scrollHeight/scrollWidth = the room the content needs.
      const availHeight = content.clientHeight;
      const availWidth = content.clientWidth;
      if (!availHeight || !availWidth) return;

      let neededHeight = Math.max(availHeight, content.scrollHeight);
      let neededWidth = Math.max(availWidth, content.scrollWidth);

      if (neededHeight <= availHeight + 1 && neededWidth <= availWidth + 1) return;

      // Lay the content out in a box big enough for it, then shrink that whole
      // box back onto the page. Both dimensions use the same factor, so the
      // design keeps its proportions exactly; it just gets slightly smaller.
      let scale = 1;
      for (let pass = 0; pass < 3; pass += 1) {
        scale = Math.min(availHeight / neededHeight, availWidth / neededWidth);

        // Sized so that, once scaled, the block lands on exactly the page area:
        // it fills the sheet rather than floating short of the bottom edge.
        const boxHeight = availHeight / scale;
        const boxWidth = availWidth / scale;

        content.style.transform = 'none';
        content.style.flexGrow = '0';
        content.style.height = `${boxHeight}px`;
        content.style.width = `${boxWidth}px`;

        // The extra room can change how the text wraps, so measure again.
        const settledHeight = Math.max(boxHeight, content.scrollHeight);
        const settledWidth = Math.max(boxWidth, content.scrollWidth);
        if (settledHeight <= boxHeight + 1 && settledWidth <= boxWidth + 1) break;
        neededHeight = settledHeight;
        neededWidth = settledWidth;
      }

      content.style.transformOrigin = 'top left';
      content.style.transform = `scale(${scale})`;
      // The unscaled box still takes up its full height in the flex column;
      // pull the leftover back so the sheet stays exactly A4 tall.
      content.style.marginBottom = `${-(availHeight / scale - availHeight)}px`;
    };

    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };

    // Printing cannot wait for an animation frame: the browser paginates as
    // soon as beforeprint returns, so this one has to be measured inline.
    const fitNow = () => {
      if (frame) { cancelAnimationFrame(frame); frame = null; }
      fit();
    };

    schedule();

    // Fonts can resolve after the first paint; re-fit once they do.
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (!cancelled) schedule(); }).catch(() => {});
    }

    window.addEventListener('resize', schedule);
    window.addEventListener('beforeprint', fitNow);
    window.addEventListener('afterprint', schedule);

    // Safari and some older engines never fire beforeprint; the print media
    // query flipping is the equivalent signal there.
    const printQuery = window.matchMedia ? window.matchMedia('print') : null;
    const onPrintQuery = (e) => { if (e.matches) fitNow(); else schedule(); };
    if (printQuery) {
      if (printQuery.addEventListener) printQuery.addEventListener('change', onPrintQuery);
      else if (printQuery.addListener) printQuery.addListener(onPrintQuery);
    }

    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('beforeprint', fitNow);
      window.removeEventListener('afterprint', schedule);
      if (printQuery) {
        if (printQuery.removeEventListener) printQuery.removeEventListener('change', onPrintQuery);
        else if (printQuery.removeListener) printQuery.removeListener(onPrintQuery);
      }
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function BillPreview({ settings, bill, onFieldClick = null, onSave = null }) {
  const containerRef = useRef(null);
  const contentRef = useRef(null);

  useFitToPage(contentRef, [bill, settings]);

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
  const rowSpanPadding = '10px';
  const clerkMarginTop = '10px';

  // Adjust table font size and row padding with standard CSS instead of CSS
  // `zoom` (which breaks glyph spacing and borders in Safari and html2canvas).
  let tableFontSize = '12pt';
  let rowPadding = '12px 8px';
  if (itemCount >= 6) {
    tableFontSize = '10pt';
    rowPadding = '6px 6px';
  } else if (itemCount >= 4) {
    tableFontSize = '10.5pt';
    rowPadding = '8px 6px';
  } else if (itemCount >= 2) {
    tableFontSize = '11pt';
    rowPadding = '10px 8px';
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
            /* Keep the fallback chain explicit and identical everywhere: a PC
               without Bookman Old Style must land on a font with predictable
               metrics rather than on whatever the system default serif is. */
            font-family: "Bookman Old Style", "Bookman Old Style Regular", Bookman, "URW Bookman L", Georgia, "Times New Roman", Times, serif;
            font-variant-numeric: lining-nums;
            font-kerning: normal;
            line-height: 1.15;
            text-transform: capitalize;
          }
          /* Nothing may ever bleed outside the sheet, on any machine. */
          .bill-paper {
            overflow: hidden;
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
              /* Identical to the on-screen padding on purpose. The fit-to-page
                 pass measures the sheet as it is on screen; if printing used a
                 different content box, that measurement would no longer hold
                 and the content could land outside the page. */
              padding: 1.2cm 2.2cm 1cm 2.2cm !important;
              box-sizing: border-box !important;
              margin: 0 auto !important;
              box-shadow: none !important;
              page-break-inside: avoid !important;
              page-break-after: avoid !important;
              /* Hard guarantee: never print anything outside the sheet. */
              overflow: hidden !important;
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
        <div
          ref={contentRef}
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            flexGrow: 1,
            minHeight: 0,
            minWidth: 0
          }}
        >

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
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', textAlign: 'center', border: '1px solid black', fontSize: tableFontSize, height: '100%' }}>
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
                          style={{ ...cellBorders, padding: rowSpanPadding, verticalAlign: 'middle', whiteSpace: 'pre-line', textAlign: 'center', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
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
                      <td {...interactiveProps('items', 'Ledger Items')} style={{ ...cellBorders, padding: rowPadding, verticalAlign: 'top', textAlign: 'center', fontStyle: item.itemType === 'remarks' ? 'italic' : 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                        <span data-field="item-nature">{renderWrappedLines(toTitleCase(item.nature), 28)}</span>
                      </td>
                      <td {...interactiveProps('items', 'Ledger Items')} style={{ ...cellBorders, padding: rowPadding, verticalAlign: 'top', textAlign: 'center', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', marginTop: 'auto', marginBottom: bottomMargin, fontSize: '10pt', minWidth: 0 }}>

          {/* Bank Details Box */}
          <div style={{ border: '1px solid black', padding: '12px 26px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12.5pt', fontFamily: '"Bookman Old Style", Georgia, serif', fontWeight: '600', color: 'black', minWidth: '320px', flexShrink: 0, whiteSpace: 'nowrap', boxSizing: 'border-box' }}>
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
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '1px', fontFamily: '"Times New Roman", Times, serif', fontSize: '11pt', color: 'black', whiteSpace: 'nowrap', marginTop: clerkMarginTop, flexShrink: 0 }}>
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
