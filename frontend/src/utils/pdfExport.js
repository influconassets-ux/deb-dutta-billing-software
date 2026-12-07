// Shared, device-independent settings for the html2canvas -> jsPDF export.
//
// The bill is laid out in millimetres (210mm x 282mm = A4). html2canvas, on the
// other hand, rasterises whatever the browser happens to have painted *right
// now*, at whatever window size and device pixel ratio the machine uses. On a
// different PC that meant a different capture box than the one we design for,
// which is what made saved bills come out overlapped on the client's machine
// while they looked fine here. Pinning the capture viewport to the paper size
// makes every machine produce the identical page.

const PX_PER_MM = 96 / 25.4;

export const PAPER_WIDTH_PX = Math.ceil(210 * PX_PER_MM);  // 794
export const PAPER_HEIGHT_PX = Math.ceil(297 * PX_PER_MM); // 1123

/**
 * Wait until webfonts are resolved and the browser has actually painted the
 * node we are about to capture. Without this the capture can happen while the
 * fallback font is still in use, which shifts every line.
 */
export async function waitForPaint() {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch { /* font loading is best effort */ }
  }
  await new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * html2pdf options for a single A4 bill page.
 * @param {string} filename
 * @param {HTMLElement} [element] the node being captured, used to size the capture box
 */
export function pdfOptions(filename, element) {
  const rect = element && element.getBoundingClientRect
    ? element.getBoundingClientRect()
    : null;

  const width = rect && rect.width ? Math.ceil(rect.width) : PAPER_WIDTH_PX;
  const height = rect && rect.height ? Math.ceil(rect.height) : PAPER_HEIGHT_PX;

  return {
    margin: 0,
    filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      // Fixed raster density, independent of the screen's devicePixelRatio or
      // the browser zoom level the user happens to be on.
      scale: 2,
      dpi: 192,
      useCORS: true,
      letterRendering: true,
      backgroundColor: '#ffffff',
      logging: false,
      // Pin the virtual viewport to the paper, so nothing reflows to the
      // client's actual window size during the capture.
      width,
      height,
      windowWidth: Math.max(width, PAPER_WIDTH_PX),
      windowHeight: Math.max(height, PAPER_HEIGHT_PX),
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      removeContainer: true
    },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
    pagebreak: { mode: 'avoid-all' }
  };
}
