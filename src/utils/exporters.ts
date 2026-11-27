/**
 * Fast note exporters (Markdown, Standalone HTML, Print/PDF)
 * Pure transformation helpers work in both browser and Node test environments.
 */

export function sanitizeExportFilename(name: string): string {
  return (name || 'nota')
    .trim()
    .replace(/[^a-z0-9àèéìòù_-]/gi, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'nota';
}

function decodeHtmlBasic(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(html: string): string {
  return decodeHtmlBasic(html.replace(/<[^>]+>/g, ''));
}

/**
 * Pure regex/structural HTML -> Markdown converter (runs identically in browser & Node tests).
 */
export function htmlStringToMarkdown(html: string): string {
  if (!html || !html.trim()) return '';

  let work = html
    // Remove SVG drawing layers from markdown text output
    .replace(/<svg\b[^>]*class="[^"]*note-drawing-svg[^"]*"[^>]*>[\s\S]*?<\/svg>/gi, '\n\n*[Disegni e annotazioni a mano]*\n\n')
    // Remove toolbar buttons inside code blocks / formula boxes
    .replace(/<div[^>]*class="[^"]*note-code-header[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(/<div[^>]*class="[^"]*note-code-output[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');

  // Code blocks (.note-code-block or <pre><code>)
  work = work.replace(
    /<div[^>]*class="[^"]*note-code-block[^"]*"[^>]*data-lang="([^"]*)"[^>]*data-raw="([^"]*)"[^>]*>[\s\S]*?<\/div>\s*(?:<\/div>)?/gi,
    (_, lang, encoded) => {
      let code = '';
      try {
        code = decodeURIComponent(encoded);
      } catch {
        code = encoded;
      }
      return `\n\n\`\`\`${lang || ''}\n${code.trim()}\n\`\`\`\n\n`;
    }
  );

  work = work.replace(
    /<pre\b[^>]*>[\s\S]*?<code\b[^>]*>([\s\S]*?)<\/code>[\s\S]*?<\/pre>/gi,
    (_, inner) => `\n\n\`\`\`\n${stripTags(inner).trim()}\n\`\`\`\n\n`
  );

  // Formula boxes
  work = work.replace(
    /<div[^>]*class="[^"]*note-formula-box[^"]*"[^>]*data-formula="([^"]*)"[^>]*>[\s\S]*?<\/div>(?:\s*<\/div>)*/gi,
    (_, expr) => `\n\n> **Formula:** \`${decodeHtmlBasic(expr)}\`\n\n`
  );

  // Tables -> Markdown tables
  work = work.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, tableInner) => {
    const rows = Array.from(tableInner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi));
    if (rows.length === 0) return '';
    const mdRows: string[] = [];
    rows.forEach((rowMatch, rIdx) => {
      const cells = Array.from(rowMatch[1].matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)).map(
        c => stripTags(c[1]).replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()
      );
      if (cells.length === 0) return;
      mdRows.push(`| ${cells.join(' | ')} |`);
      if (rIdx === 0) {
        mdRows.push(`| ${cells.map(() => '---').join(' | ')} |`);
      }
    });
    return `\n\n${mdRows.join('\n')}\n\n`;
  });

  // Callouts & Blockquotes
  work = work.replace(
    /<div[^>]*class="[^"]*its-callout[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    (_, inner) => {
      const text = stripTags(inner).trim();
      return `\n\n> ${text.replace(/\n+/g, '\n> ')}\n\n`;
    }
  );
  work = work.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const text = stripTags(inner).trim();
    return `\n\n> ${text.replace(/\n+/g, '\n> ')}\n\n`;
  });

  // Headings
  work = work.replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, (_, inner) => `\n\n# ${stripTags(inner).trim()}\n\n`);
  work = work.replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (_, inner) => `\n\n## ${stripTags(inner).trim()}\n\n`);
  work = work.replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, (_, inner) => `\n\n### ${stripTags(inner).trim()}\n\n`);

  // Ordered lists
  work = work.replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner) => {
    const items = Array.from(inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi));
    return (
      '\n\n' +
      items.map((m, idx) => `${idx + 1}. ${inlineHtmlToMarkdown(m[1]).trim()}`).join('\n') +
      '\n\n'
    );
  });

  // Unordered lists
  work = work.replace(/<ul\b[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner) => {
    const items = Array.from(inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi));
    return '\n\n' + items.map(m => `- ${inlineHtmlToMarkdown(m[1]).trim()}`).join('\n') + '\n\n';
  });

  // Paragraphs & divs & line breaks
  work = work.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => `\n\n${inlineHtmlToMarkdown(inner).trim()}\n\n`);
  work = work.replace(/<div\b[^>]*>([\s\S]*?)<\/div>/gi, (_, inner) => `\n${inlineHtmlToMarkdown(inner).trim()}\n`);
  work = work.replace(/<br\s*\/?>/gi, '\n');

  work = inlineHtmlToMarkdown(work);
  work = stripTags(work);

  return work
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function inlineHtmlToMarkdown(fragment: string): string {
  return fragment
    .replace(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
    .replace(/<(?:em|i)\b[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*')
    .replace(/<mark\b[^>]*>([\s\S]*?)<\/mark>/gi, '==$1==')
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<u\b[^>]*>([\s\S]*?)<\/u>/gi, '<u>$1</u>');
}

export function buildNoteMarkdownDocument(
  title: string,
  subjectName: string,
  htmlContent: string
): string {
  const body = htmlStringToMarkdown(htmlContent);
  return `# ${title || 'Appunti'}\n\n*Materia: ${subjectName}*\n\n---\n\n${body}\n`;
}

export function buildStandaloneNoteHtml(
  title: string,
  subjectName: string,
  htmlContent: string,
  exportedDate = new Date().toLocaleString('it-IT')
): string {
  const safeTitle = (title || 'Appunti').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeSubject = (subjectName || 'Workspace ITS').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle} — ${safeSubject}</title>
  <style>
    body { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; line-height: 1.65; max-width: 820px; margin: 40px auto; padding: 0 24px; color: #0f172a; background: #ffffff; }
    h1 { font-size: 1.85rem; margin-bottom: 6px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
    .meta { font-size: 0.84rem; color: #64748b; margin-bottom: 24px; }
    pre, .note-code-block { background: #0f172a; color: #e2e8f0; padding: 14px 16px; border-radius: 10px; overflow-x: auto; font-family: ui-monospace, monospace; font-size: 0.88rem; }
    .its-callout, blockquote { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 12px 16px; margin: 14px 0; color: #1e3a8a; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    mark { background: #fef08a; padding: 1px 4px; border-radius: 4px; }
    img { max-width: 100%; border-radius: 8px; }
    @media print { body { margin: 16px auto; } }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <div class="meta">Materia: <strong>${safeSubject}</strong> · Esportato il ${exportedDate}</div>
  <article>${htmlContent}</article>
</body>
</html>`;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportActiveNoteToMarkdown(
  title: string,
  subjectName: string,
  htmlContent: string
): void {
  const md = buildNoteMarkdownDocument(title, subjectName, htmlContent);
  const filename = `${sanitizeExportFilename(subjectName)}_${sanitizeExportFilename(title)}.md`;
  downloadTextFile(md, filename, 'text/markdown;charset=utf-8');
}

export function exportActiveNoteToHtml(
  title: string,
  subjectName: string,
  htmlContent: string
): void {
  const html = buildStandaloneNoteHtml(title, subjectName, htmlContent);
  const filename = `${sanitizeExportFilename(subjectName)}_${sanitizeExportFilename(title)}.html`;
  downloadTextFile(html, filename, 'text/html;charset=utf-8');
}

export function printActiveNoteToPdf(
  title: string,
  subjectName: string,
  htmlContent: string
): void {
  const html = buildStandaloneNoteHtml(title, subjectName, htmlContent);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 150);
}
