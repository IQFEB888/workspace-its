import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  base64DataUrlToUint8Array,
  extractDocumentPreview,
  formatFileSize,
  getStudyFileExt,
  parseDocxXml,
  parsePptxSlideXml
} from './documentParser';

test('getStudyFileExt detects pdf, docx, and pptx from filename or mime type', () => {
  assert.equal(getStudyFileExt('Dispensa.PDF'), 'pdf');
  assert.equal(getStudyFileExt('Lezione1.docx'), 'docx');
  assert.equal(getStudyFileExt('Slide_Reti.pptx'), 'pptx');
  assert.equal(
    getStudyFileExt('file', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
    'docx'
  );
  assert.equal(
    getStudyFileExt('file', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'),
    'pptx'
  );
  assert.equal(getStudyFileExt('foto.png', 'image/png'), null);
});

test('formatFileSize formats KB and MB cleanly', () => {
  assert.equal(formatFileSize(0), '0 KB');
  assert.equal(formatFileSize(512), '1 KB');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB');
});

test('parseDocxXml extracts h1, h2, list items, and paragraphs with XML entities decoded', () => {
  const xml = `
    <w:document>
      <w:body>
        <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Architettura &amp; Reti</w:t></w:r></w:p>
        <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Modello ISO/OSI</w:t></w:r></w:p>
        <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>Livello 1: Fisico</w:t></w:r></w:p>
        <w:p><w:r><w:t>TCP &lt;UDP&gt; protocolli.</w:t></w:r></w:p>
      </w:body>
    </w:document>
  `;
  const result = parseDocxXml(xml);
  assert.equal(result.docxBlocks?.length, 4);
  assert.equal(result.docxBlocks?.[0].type, 'h1');
  assert.equal(result.docxBlocks?.[0].text, 'Architettura & Reti');
  assert.equal(result.docxBlocks?.[1].type, 'h2');
  assert.equal(result.docxBlocks?.[2].type, 'li');
  assert.equal(result.docxBlocks?.[3].text, 'TCP <UDP> protocolli.');
  assert.ok(result.extractedText.includes('• Livello 1: Fisico'));
});

test('extractDocumentPreview parses real zipped .docx and .pptx buffers end-to-end', async () => {
  const docxZip = new JSZip();
  docxZip.file(
    'word/document.xml',
    `<w:document><w:body>
      <w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Database SQL</w:t></w:r></w:p>
      <w:p><w:r><w:t>Normalizzazione fino alla 3NF.</w:t></w:r></w:p>
    </w:body></w:document>`
  );
  const docxBytes = await docxZip.generateAsync({ type: 'uint8array' });
  const docxPreview = await extractDocumentPreview(docxBytes, 'docx');
  assert.equal(docxPreview.docxBlocks?.length, 2);
  assert.equal(docxPreview.docxBlocks?.[0].text, 'Database SQL');
  assert.ok(docxPreview.extractedText.includes('3NF'));

  const pptxZip = new JSZip();
  pptxZip.file(
    'ppt/slides/slide2.xml',
    `<p:sld><a:p><a:t>Seconda Slide</a:t></a:p><a:p><a:t>Punto B</a:t></a:p></p:sld>`
  );
  pptxZip.file(
    'ppt/slides/slide1.xml',
    `<p:sld><a:p><a:t>Introduzione</a:t></a:p><a:p><a:t>Obiettivi del corso</a:t></a:p><a:p><a:t>Esame finale</a:t></a:p></p:sld>`
  );
  const pptxBase64 = await pptxZip.generateAsync({ type: 'base64' });
  const decoded = base64DataUrlToUint8Array(
    `data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64,${pptxBase64}`
  );
  const pptxPreview = await extractDocumentPreview(decoded, 'pptx');
  assert.equal(pptxPreview.slides?.length, 2);
  // Sorted numerically (slide 1 before slide 2)
  assert.equal(pptxPreview.slides?.[0].index, 1);
  assert.equal(pptxPreview.slides?.[0].title, 'Introduzione');
  assert.deepEqual(pptxPreview.slides?.[0].lines, ['Obiettivi del corso', 'Esame finale']);
  assert.equal(pptxPreview.slides?.[1].index, 2);
  assert.equal(pptxPreview.slides?.[1].title, 'Seconda Slide');
  assert.ok(pptxPreview.extractedText.includes('--- Slide 1: Introduzione ---'));
});

test('parsePptxSlideXml handles empty slides with fallback title', () => {
  const emptySlide = parsePptxSlideXml('<p:sld></p:sld>', 3);
  assert.equal(emptySlide.title, 'Slide 3');
  assert.deepEqual(emptySlide.lines, []);
});
