import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeExportFilename,
  htmlStringToMarkdown,
  buildNoteMarkdownDocument,
  buildStandaloneNoteHtml
} from './exporters';

test('sanitizeExportFilename normalizes spaces and special characters', () => {
  assert.equal(sanitizeExportFilename('Lezione 01: SQL & Join!'), 'Lezione_01_SQL_Join');
  assert.equal(sanitizeExportFilename('   '), 'nota');
});

test('htmlStringToMarkdown converts headings, inline formatting, lists, callouts, and tables', () => {
  const html = `
    <h1>Database Relazionali</h1>
    <p>Un <strong>database</strong> usa <em>tabelle</em> con <mark>chiavi primarie</mark>.</p>
    <div class="its-callout"><strong>Nota in evidenza:</strong> Usa sempre indici sulle FK.</div>
    <ul><li>Prima forma normale</li><li>Seconda forma normale</li></ul>
    <table><tr><th>Campo</th><th>Tipo</th></tr><tr><td>id</td><td>INT</td></tr></table>
  `;
  const md = htmlStringToMarkdown(html);
  assert.match(md, /# Database Relazionali/);
  assert.match(md, /\*\*database\*\*/);
  assert.match(md, /\*tabelle\*/);
  assert.match(md, /==chiavi primarie==/);
  assert.match(md, /> Nota in evidenza: Usa sempre indici sulle FK\./);
  assert.match(md, /- Prima forma normale/);
  assert.match(md, /\| Campo \| Tipo \|/);
  assert.match(md, /\| id \| INT \|/);
});

test('buildNoteMarkdownDocument includes title and subject header', () => {
  const doc = buildNoteMarkdownDocument('Normalizzazione', 'Database', '<p>Testo</p>');
  assert.ok(doc.startsWith('# Normalizzazione'));
  assert.ok(doc.includes('*Materia: Database*'));
  assert.ok(doc.includes('Testo'));
});

test('buildStandaloneNoteHtml generates valid escaped HTML document', () => {
  const html = buildStandaloneNoteHtml('Lezione <1>', 'Reti & Sistemi', '<p>Contenuto</p>', '27/11/2026');
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('Lezione &lt;1&gt;'));
  assert.ok(html.includes('Reti & Sistemi'));
  assert.ok(html.includes('<article><p>Contenuto</p></article>'));
});
