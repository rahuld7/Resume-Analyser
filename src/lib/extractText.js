const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

function normalizeText(text) {
  return (text || '')
    .toString()
    // collapse excessive whitespace/newlines
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isProbablyEmpty(text) {
  if (!text) return true;
  // Count non-whitespace characters
  const n = text.replace(/\s+/g, '').length;
  return n < 30;
}

async function extractTextFromPdf(buffer) {
  const parsed = await pdfParse(buffer);

  // pdf-parse typically returns parsed.text, but some PDFs can be tricky.
  // Try a couple of fallbacks before we give up.
  const direct = normalizeText(parsed?.text);
  if (!isProbablyEmpty(direct)) return direct;

  const alt = normalizeText(parsed?.text?.toString?.() ?? '');
  if (!isProbablyEmpty(alt)) return alt;

  // last resort: if pdf-parse provided any structured items (rare), join them
  if (Array.isArray(parsed?.items) && parsed.items.length) {
    const joined = normalizeText(parsed.items.map((it) => it?.str).filter(Boolean).join('\n'));
    if (!isProbablyEmpty(joined)) return joined;
  }

  return direct; // might be empty; caller will handle
}

async function extractTextFromDocx(buffer) {
  // extractRawText is usually enough; however some docx files may behave oddly.
  const raw = await mammoth.extractRawText({ buffer });
  const direct = normalizeText(raw?.value);
  if (!isProbablyEmpty(direct)) return direct;

  // Fallback to full document text extraction (still plain text)
  const alt = await mammoth.extractToText({ buffer });
  const altText = normalizeText(alt);
  if (!isProbablyEmpty(altText)) return altText;

  return direct; // might be empty; caller will handle
}

function getExt(originalname = '') {
  const parts = originalname.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

async function extractTextFromFile({ originalname, buffer, mimetype }) {
  const ext = getExt(originalname);
  const type = (mimetype || '').toLowerCase();

  // Prefer extension, but fall back to mimetype if needed.
  const isPdf = ext === 'pdf' || type === 'application/pdf';
  const isDocx = ext === 'docx' || type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (!isPdf && !isDocx) {
    const name = originalname || 'uploaded file';
    throw new Error(`Unsupported file type for ${name}. Please upload a .pdf or .docx resume.`);
  }

  if (isPdf) return extractTextFromPdf(buffer);
  return extractTextFromDocx(buffer);
}

module.exports = { extractTextFromFile };
