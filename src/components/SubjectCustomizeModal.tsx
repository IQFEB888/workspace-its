import React, { useState, useEffect } from 'react';
import { SubjectItem } from '../types';
import { getSubjectDotColor } from '../utils/ideTheme';

interface SubjectCustomizeModalProps {
  subject: SubjectItem | null;
  onClose: () => void;
  onSave: (subjectId: string, meta: { color: string; systemPrompt: string }) => void;
}

const SUBJECT_COLOR_SWATCHES = [
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#64748b'
];

const TUTOR_PROMPT_PRESETS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Docente ITS Pratico',
    prompt:
      'Spiega ogni concetto in modo pratico orientato al lavoro ITS, con esempi reali, best practice e mini-esercizi di verifica.'
  },
  {
    label: 'Preparazione Esame',
    prompt:
      'Focus esame ITS: evidenzia definizioni chiave, possibili domande orali, errori comuni da evitare e schemi riassuntivi.'
  },
  {
    label: 'Codice & Architettura',
    prompt:
      'Prediligi esempi di codice pulito e commentato, complessità, pattern architetturali e debugging passo-passo.'
  }
];

export const SubjectCustomizeModal: React.FC<SubjectCustomizeModalProps> = ({
  subject,
  onClose,
  onSave
}) => {
  const [color, setColor] = useState<string>('#3b82f6');
  const [systemPrompt, setSystemPrompt] = useState<string>('');

  useEffect(() => {
    if (subject) {
      setColor(subject.color || getSubjectDotColor(subject.name));
      setSystemPrompt(subject.systemPrompt || '');
    }
  }, [subject]);

  useEffect(() => {
    if (!subject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [subject, onClose]);

  if (!subject) return null;

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1300 }}>
      <div
        className="modal-box subject-customize-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Personalizza materia ${subject.name}`}
      >
        <div className="subject-customize-header">
          <div className="subject-customize-title-wrap">
            <span className="subject-customize-dot" style={{ backgroundColor: color }} />
            <div>
              <h3>Personalizza &ldquo;{subject.name}&rdquo;</h3>
              <p>Scegli il colore identificativo e le istruzioni dedicate per Gemini AI in questa materia.</p>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>

        <div className="subject-customize-section">
          <label className="subject-customize-label">Colore Materia</label>
          <div className="subject-color-row">
            {SUBJECT_COLOR_SWATCHES.map(swatch => (
              <button
                key={swatch}
                type="button"
                className={`subject-color-swatch ${color.toLowerCase() === swatch ? 'is-selected' : ''}`}
                style={{ backgroundColor: swatch }}
                onClick={() => setColor(swatch)}
                title={`Seleziona colore ${swatch}`}
                aria-label={`Colore ${swatch}`}
              />
            ))}
            <label className="subject-color-picker" title="Colore personalizzato">
              <input
                type="color"
                value={color.startsWith('#') ? color : '#3b82f6'}
                onChange={e => setColor(e.target.value)}
              />
              <span>Custom</span>
            </label>
          </div>
        </div>

        <div className="subject-customize-section">
          <div className="subject-customize-label-row">
            <label htmlFor="subject-ai-prompt" className="subject-customize-label">
              Istruzioni Tutor AI (System Prompt)
            </label>
            {systemPrompt && (
              <button
                type="button"
                className="subject-prompt-clear"
                onClick={() => setSystemPrompt('')}
              >
                Pulisci
              </button>
            )}
          </div>
          <div className="subject-prompt-presets">
            {TUTOR_PROMPT_PRESETS.map(preset => (
              <button
                key={preset.label}
                type="button"
                className="subject-preset-btn"
                onClick={() => setSystemPrompt(preset.prompt)}
              >
                + {preset.label}
              </button>
            ))}
          </div>
          <textarea
            id="subject-ai-prompt"
            className="subject-prompt-textarea"
            rows={4}
            value={systemPrompt}
            onChange={e => setSystemPrompt(e.target.value)}
            placeholder="Es. Sei un docente esperto di SQL e modellazione relazionale. Rispondi sempre con query di esempio e spiegazioni concise..."
          />
        </div>

        <div className="subject-customize-footer">
          <button type="button" className="dialog-btn" onClick={onClose}>
            Annulla
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            onClick={() => {
              onSave(subject.id, { color, systemPrompt: systemPrompt.trim() });
              onClose();
            }}
          >
            Salva Personalizzazione
          </button>
        </div>
      </div>
    </div>
  );
};
