import React, { useEffect, useState } from 'react';
import { MaterialItem } from '../types';
import {
  DocumentPreviewData,
  StudyFileExt,
  base64DataUrlToUint8Array,
  extractDocumentPreview,
  getStudyFileExt
} from '../utils/documentParser';

interface DocumentSlidePreviewProps {
  material: MaterialItem;
  resolvedUrl?: string;
  onAskAiAboutContent?: (title: string, text: string) => void;
  compact?: boolean;
}

export const DocumentSlidePreview: React.FC<DocumentSlidePreviewProps> = ({
  material,
  resolvedUrl,
  onAskAiAboutContent,
  compact = false
}) => {
  const ext: StudyFileExt | null =
    material.fileType === 'docx'
      ? 'docx'
      : material.fileType === 'pptx'
        ? 'pptx'
        : getStudyFileExt(material.fileName || material.name, material.mimeType || '');

  const [data, setData] = useState<DocumentPreviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [showAllSlides, setShowAllSlides] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSlideIndex(0);

    const loadDoc = async () => {
      try {
        if (!ext || ext === 'pdf') {
          if (active) {
            setData(material.extractedText ? { extractedText: material.extractedText } : null);
            setLoading(false);
          }
          return;
        }

        const sourceUrl = resolvedUrl || material.fileData || '';
        if (!sourceUrl) {
          if (active) {
            setData(
              material.extractedText
                ? {
                    extractedText: material.extractedText,
                    docxBlocks: material.extractedText
                      .split(/\n{2,}/)
                      .filter(Boolean)
                      .map(t => ({ type: 'p' as const, text: t }))
                  }
                : null
            );
            setLoading(false);
          }
          return;
        }

        let bytes: Uint8Array;
        if (sourceUrl.startsWith('data:')) {
          bytes = base64DataUrlToUint8Array(sourceUrl);
        } else {
          const resp = await fetch(sourceUrl);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const buf = await resp.arrayBuffer();
          bytes = new Uint8Array(buf);
        }

        const parsed = await extractDocumentPreview(bytes, ext);
        if (!active) return;

        if (
          !parsed.extractedText &&
          (!parsed.slides || parsed.slides.length === 0) &&
          (!parsed.docxBlocks || parsed.docxBlocks.length === 0) &&
          material.extractedText
        ) {
          setData({
            extractedText: material.extractedText,
            docxBlocks: material.extractedText
              .split(/\n{2,}/)
              .filter(Boolean)
              .map(t => ({ type: 'p' as const, text: t }))
          });
        } else {
          setData(parsed);
        }
      } catch (err) {
        if (!active) return;
        if (material.extractedText) {
          setData({
            extractedText: material.extractedText,
            docxBlocks: material.extractedText
              .split(/\n{2,}/)
              .filter(Boolean)
              .map(t => ({ type: 'p' as const, text: t }))
          });
        } else {
          console.warn('Errore parsing documento:', err);
          setError('Impossibile leggere il contenuto di questo documento.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDoc();
    return () => {
      active = false;
    };
  }, [material.id, material.fileData, material.extractedText, resolvedUrl, ext]);

  const slides = data?.slides || [];
  const docxBlocks = data?.docxBlocks || [];

  useEffect(() => {
    if (ext !== 'pptx' || slides.length <= 1 || showAllSlides) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setSlideIndex(prev => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex(prev => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ext, slides.length, showAllSlides]);

  if (loading) {
    return (
      <div className={`doc-slide-preview ${compact ? 'is-compact' : ''}`}>
        <div className="doc-preview-empty">⏳ Lettura documento {ext?.toUpperCase() || ''}...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`doc-slide-preview ${compact ? 'is-compact' : ''}`}>
        <div className="doc-preview-empty">⚠️ {error}</div>
      </div>
    );
  }

  // PowerPoint Slides View
  if (ext === 'pptx' && slides.length > 0) {
    const safeIdx = Math.max(0, Math.min(slideIndex, slides.length - 1));
    const currentSlide = slides[safeIdx];

    return (
      <div className={`doc-slide-preview is-pptx ${compact ? 'is-compact' : ''}`}>
        <div className="doc-preview-toolbar">
          <div className="doc-preview-nav">
            <span className="doc-preview-badge pptx">PPTX</span>
            {!showAllSlides ? (
              <>
                <button
                  type="button"
                  className="doc-nav-btn"
                  disabled={safeIdx <= 0}
                  onClick={() => setSlideIndex(prev => Math.max(0, prev - 1))}
                  aria-label="Slide precedente"
                >
                  ◀
                </button>
                <span className="doc-slide-counter">
                  Slide {safeIdx + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  className="doc-nav-btn"
                  disabled={safeIdx >= slides.length - 1}
                  onClick={() => setSlideIndex(prev => Math.min(slides.length - 1, prev + 1))}
                  aria-label="Slide successiva"
                >
                  ▶
                </button>
              </>
            ) : (
              <span className="doc-slide-counter">{slides.length} slide totali</span>
            )}
          </div>

          <div className="doc-preview-actions">
            <button
              type="button"
              className={`doc-action-btn ${showAllSlides ? 'is-active' : ''}`}
              onClick={() => setShowAllSlides(prev => !prev)}
            >
              {showAllSlides ? '🖼️ Slide singola' : '📑 Tutte le slide'}
            </button>
            {onAskAiAboutContent && (
              <button
                type="button"
                className="doc-action-btn is-ai"
                onClick={() => {
                  const content = showAllSlides
                    ? data?.extractedText || ''
                    : `Slide ${currentSlide.index}: ${currentSlide.title}\n${currentSlide.lines.join('\n')}`;
                  onAskAiAboutContent(
                    showAllSlides ? material.name : `${material.name} (Slide ${currentSlide.index})`,
                    content
                  );
                }}
              >
                ✦ Chiedi all&apos;AI
              </button>
            )}
          </div>
        </div>

        <div className="doc-slides-stage">
          {showAllSlides ? (
            <div className="doc-slides-list">
              {slides.map((slide, idx) => (
                <article key={slide.index} className="doc-slide-card">
                  <div className="doc-slide-card-head">
                    <span className="doc-slide-num">Slide {idx + 1}</span>
                    {onAskAiAboutContent && (
                      <button
                        type="button"
                        className="doc-slide-mini-ai"
                        onClick={() =>
                          onAskAiAboutContent(
                            `${material.name} (Slide ${idx + 1})`,
                            `${slide.title}\n${slide.lines.join('\n')}`
                          )
                        }
                      >
                        ✦ Spiega
                      </button>
                    )}
                  </div>
                  <h3 className="doc-slide-title">{slide.title}</h3>
                  {slide.lines.length > 0 ? (
                    <ul className="doc-slide-bullets">
                      {slide.lines.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="doc-slide-muted">Slide titolo / senza testo aggiuntivo.</p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <article className="doc-slide-card is-single">
              <div className="doc-slide-card-head">
                <span className="doc-slide-num">
                  Slide {currentSlide.index} di {slides.length}
                </span>
                <span className="doc-slide-hint">Usa ← → per cambiare slide</span>
              </div>
              <h3 className="doc-slide-title">{currentSlide.title}</h3>
              {currentSlide.lines.length > 0 ? (
                <ul className="doc-slide-bullets">
                  {currentSlide.lines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="doc-slide-muted">Slide titolo / senza punti elenco.</p>
              )}
            </article>
          )}
        </div>
      </div>
    );
  }

  // Word Document View
  if (docxBlocks.length > 0 || data?.extractedText) {
    const blocks =
      docxBlocks.length > 0
        ? docxBlocks
        : (data?.extractedText || '')
            .split(/\n{2,}/)
            .filter(Boolean)
            .map(t => ({ type: 'p' as const, text: t }));

    const wordCount = (data?.extractedText || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    return (
      <div className={`doc-slide-preview is-docx ${compact ? 'is-compact' : ''}`}>
        <div className="doc-preview-toolbar">
          <div className="doc-preview-nav">
            <span className="doc-preview-badge docx">DOCX</span>
            <span className="doc-slide-counter">{wordCount} parole</span>
          </div>
          <div className="doc-preview-actions">
            {onAskAiAboutContent && (
              <button
                type="button"
                className="doc-action-btn is-ai"
                onClick={() => onAskAiAboutContent(material.name, data?.extractedText || '')}
              >
                ✦ Chiedi all&apos;AI
              </button>
            )}
          </div>
        </div>

        <div className="doc-docx-paper">
          {blocks.map((block, idx) => {
            if (block.type === 'h1') {
              return (
                <h1 key={idx} className="doc-docx-h1">
                  {block.text}
                </h1>
              );
            }
            if (block.type === 'h2') {
              return (
                <h2 key={idx} className="doc-docx-h2">
                  {block.text}
                </h2>
              );
            }
            if (block.type === 'li') {
              return (
                <div key={idx} className="doc-docx-li">
                  <span className="doc-docx-bullet">•</span>
                  <span>{block.text}</span>
                </div>
              );
            }
            return (
              <p key={idx} className="doc-docx-p">
                {block.text}
              </p>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`doc-slide-preview ${compact ? 'is-compact' : ''}`}>
      <div className="doc-preview-empty">
        Nessun contenuto testuale estraibile da questo documento.
      </div>
    </div>
  );
};
