import JSZip from 'jszip';

export type StudyFileExt = 'pdf' | 'docx' | 'pptx';

export interface ParsedSlide {
  index: number;
  title: string;
  lines: string[];
}

export interface ParsedDocBlock {
  type: 'h1' | 'h2' | 'p' | 'li';
  text: string;
}

export interface DocumentPreviewData {
  extractedText: string;
  slides?: ParsedSlide[];
  docxBlocks?: ParsedDocBlock[];
}

export function getStudyFileExt(filename: string, mimeType = ''): StudyFileExt | null {
  const lower = (filename || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (lower.endsWith('.pdf') || mime === 'application/pdf') return 'pdf';
  if (
    lower.endsWith('.docx') ||
    mime.includes('wordprocessingml.document')
  ) {
    return 'docx';
  }
  if (
    lower.endsWith('.pptx') ||
    mime.includes('presentationml.presentation')
  ) {
    return 'pptx';
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function base64DataUrlToUint8Array(base64OrDataUrl: string): Uint8Array {
  const rawBase64 = base64OrDataUrl.includes(';base64,')
    ? base64OrDataUrl.split(';base64,')[1]
    : base64OrDataUrl;
  const binary =
    typeof atob === 'function'
      ? atob(rawBase64)
      : Buffer.from(rawBase64, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/**
 * Pure XML parser for Word `word/document.xml` (works in both browser and Node).
 */
export function parseDocxXml(xmlText: string): DocumentPreviewData {
  const docxBlocks: ParsedDocBlock[] = [];
  const textLines: string[] = [];

  const paragraphMatches = xmlText.match(/<w:p\b[\s\S]*?<\/w:p>/g) || [];
  for (const pXml of paragraphMatches) {
    const textMatches = Array.from(pXml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g));
    const rawText = textMatches
      .map(m => decodeXmlEntities(m[1] || ''))
      .join('')
      .trim();
    if (!rawText) continue;

    const styleMatch = pXml.match(/<w:pStyle\b[^>]*w:val="([^"]+)"/i);
    const pStyle = styleMatch?.[1] || '';
    const hasNum = /<w:numPr\b/.test(pXml);

    let type: ParsedDocBlock['type'] = 'p';
    if (/^(Heading1|Title|Titolo1)/i.test(pStyle)) {
      type = 'h1';
    } else if (/^(Heading|Titolo)/i.test(pStyle)) {
      type = 'h2';
    } else if (hasNum) {
      type = 'li';
    }

    docxBlocks.push({ type, text: rawText });
    textLines.push(type === 'li' ? `• ${rawText}` : rawText);
  }

  return {
    extractedText: textLines.join('\n\n').slice(0, 195000),
    docxBlocks
  };
}

/**
 * Pure XML parser for a single PowerPoint slide XML (`ppt/slides/slideN.xml`).
 */
export function parsePptxSlideXml(xmlText: string, index: number): ParsedSlide {
  const paragraphMatches = xmlText.match(/<a:p\b[\s\S]*?<\/a:p>/g) || [];
  const lines: string[] = [];

  for (const pXml of paragraphMatches) {
    const textMatches = Array.from(pXml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g));
    const line = textMatches
      .map(m => decodeXmlEntities(m[1] || ''))
      .join('')
      .trim();
    if (line) lines.push(line);
  }

  const title = lines[0] || `Slide ${index}`;
  const bodyLines = lines.length > 1 ? lines.slice(1) : [];
  return { index, title, lines: bodyLines };
}

export async function parseDocxFromBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<DocumentPreviewData> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    return { extractedText: '', docxBlocks: [] };
  }
  const xmlText = await docFile.async('text');
  return parseDocxXml(xmlText);
}

export async function parsePptxFromBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<DocumentPreviewData> {
  const zip = await JSZip.loadAsync(buffer);
  const slideEntries = Object.keys(zip.files)
    .map(path => {
      const match = path.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      return match ? { path, index: Number(match[1]) } : null;
    })
    .filter((item): item is { path: string; index: number } => item !== null)
    .sort((a, b) => a.index - b.index);

  const slides: ParsedSlide[] = [];
  const textSections: string[] = [];

  for (const entry of slideEntries) {
    const file = zip.file(entry.path);
    if (!file) continue;
    const xmlText = await file.async('text');
    const slide = parsePptxSlideXml(xmlText, entry.index);
    slides.push(slide);
    if (slide.title || slide.lines.length > 0) {
      textSections.push(
        `--- Slide ${slide.index}: ${slide.title} ---\n${slide.lines.join('\n')}`.trim()
      );
    }
  }

  return {
    extractedText: textSections.join('\n\n').slice(0, 195000),
    slides
  };
}

export async function extractDocumentPreview(
  buffer: ArrayBuffer | Uint8Array,
  ext: StudyFileExt
): Promise<DocumentPreviewData> {
  if (ext === 'docx') return parseDocxFromBuffer(buffer);
  if (ext === 'pptx') return parsePptxFromBuffer(buffer);
  return { extractedText: '' };
}
