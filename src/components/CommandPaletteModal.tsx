import React, { useState, useEffect, useMemo, useRef } from 'react';
import { MaterialItem, PageItem, SubjectItem } from '../types';

export interface CommandPaletteAction {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  group: 'Azioni Rapide' | 'Schede Appunti' | 'Materie' | 'Materiali & PDF' | 'Layout IDE';
  shortcut?: string;
  onExecute: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: SubjectItem[];
  pagesBySubject: Record<string, PageItem[]>;
  materialsBySubject: Record<string, MaterialItem[]>;
  quickActions: CommandPaletteAction[];
  onJumpToSubject: (subjectId: string) => void;
  onJumpToPage: (subjectId: string, pageId: string) => void;
  onOpenMaterial: (subjectId: string, material: MaterialItem) => void;
  onCreateCalendarReminderFromCommand?: (rawText: string) => boolean;
  uiStyle?: 'ide' | 'classic';
}

const renderIdeCommandIcon = (item: CommandPaletteAction) => {
  if (item.id === 'instant_cal_reminder' || item.id.includes('calendar')) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    );
  }
  switch (item.group) {
    case 'Schede Appunti':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      );
    case 'Materie':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'Materiali & PDF':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'Layout IDE':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
          <line x1="15" y1="3" x2="15" y2="21" />
        </svg>
      );
    default:
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
  }
};

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  subjects,
  pagesBySubject,
  materialsBySubject,
  quickActions,
  onJumpToSubject,
  onJumpToPage,
  onOpenMaterial,
  onCreateCalendarReminderFromCommand,
  uiStyle = 'classic'
}) => {
  const isIde = uiStyle === 'ide';
  const [query, setQuery] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setHoveredIndex(null);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const allItems = useMemo<CommandPaletteAction[]>(() => {
    const list: CommandPaletteAction[] = [...quickActions];

    // Add all note tabs across every subject
    Object.entries(pagesBySubject).forEach(([subId, subPages]) => {
      (subPages || []).forEach(p => {
        list.push({
          id: `page_${subId}_${p.id}`,
          title: p.name,
          subtitle: `Scheda appunti in ${subId}`,
          icon: '📝',
          group: 'Schede Appunti',
          onExecute: () => onJumpToPage(subId, p.id)
        });
      });
    });

    // Add subjects
    subjects.forEach(sub => {
      list.push({
        id: `sub_${sub.id}`,
        title: sub.name,
        subtitle: 'Passa a questa materia',
        icon: '📚',
        group: 'Materie',
        onExecute: () => onJumpToSubject(sub.id)
      });
    });

    // Add materials
    Object.entries(materialsBySubject).forEach(([subId, mats]) => {
      (mats || []).forEach(m => {
        list.push({
          id: `mat_${subId}_${m.id}`,
          title: m.name,
          subtitle: `${m.category || 'Dispensa'} · ${subId}`,
          icon: m.fileType === 'pdf' ? '📕' : '📎',
          group: 'Materiali & PDF',
          onExecute: () => onOpenMaterial(subId, m)
        });
      });
    });

    return list;
  }, [quickActions, pagesBySubject, subjects, materialsBySubject, onJumpToPage, onJumpToSubject, onOpenMaterial]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();

    // Quick subject filter shortcut ">u" (matches VS Code / ITS Study Assistant Command Palette)
    if (q.startsWith('>u')) {
      const subFilter = q.slice(2).trim();
      return subjects
        .filter(s => !subFilter || s.name.toLowerCase().includes(subFilter))
        .map<CommandPaletteAction>(sub => ({
          id: `quick_sub_${sub.id}`,
          title: `Passa alla materia: ${sub.name}`,
          subtitle: 'Materia · Comando rapido >u',
          icon: '📚',
          group: 'Materie',
          shortcut: '>u',
          onExecute: () => onJumpToSubject(sub.id)
        }));
    }

    const base = !q
      ? allItems.slice(0, 18)
      : allItems
          .filter(
            item =>
              item.title.toLowerCase().includes(q) ||
              item.subtitle.toLowerCase().includes(q) ||
              item.group.toLowerCase().includes(q)
          )
          .slice(0, 20);

    // If user types something starting with "promemoria" or "ricordami", offer instant calendar creation
    if (
      q.length >= 6 &&
      onCreateCalendarReminderFromCommand &&
      /\b(promemoria|ricordami|aggiungi|esame|lezione|compito)\b/i.test(q)
    ) {
      base.unshift({
        id: 'instant_cal_reminder',
        title: `Crea promemoria: "${query.trim()}"`,
        subtitle: 'Salva subito nel Calendario Studi & Google Calendar',
        icon: '📅',
        group: 'Azioni Rapide',
        shortcut: 'Invio',
        onExecute: () => {
          onCreateCalendarReminderFromCommand(query.trim());
        }
      });
    }

    return base;
  }, [allItems, query, subjects, onJumpToSubject, onCreateCalendarReminderFromCommand]);

  useEffect(() => {
    setActiveIndex(0);
    setHoveredIndex(null);
  }, [query]);

  // Global keyboard handler while modal is open so arrows work immediately
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(i => (filteredItems.length ? (i + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(i =>
          filteredItems.length ? (i - 1 + filteredItems.length) % filteredItems.length : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredItems[activeIndex];
        if (chosen) {
          onClose();
          chosen.onExecute();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, activeIndex, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  if (!isOpen) return null;

  const runItem = (item: CommandPaletteAction | undefined) => {
    if (!item) return;
    onClose();
    item.onExecute();
  };

  return (
    <div className="modal-overlay cmd-palette-overlay" onClick={onClose}>
      <div
        className="cmd-palette-box"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label="Command Palette"
      >
        <div className="cmd-palette-input-row">
          <span className="cmd-palette-search-icon" aria-hidden="true">
            {isIde ? '>_' : '⚡'}
          </span>
          <input
            ref={inputRef}
            type="text"
            className="cmd-palette-input"
            placeholder={
              isIde
                ? "Cerca schede, materie (>u), materiali, comandi o 'promemoria...'"
                : "Cerca schede, materie, PDF, azioni o scrivi 'promemoria domani alle 16...' "
            }
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <kbd className="cmd-palette-kbd">ESC</kbd>
        </div>

        <div className="cmd-palette-results" onMouseLeave={() => setHoveredIndex(null)}>
          {filteredItems.length === 0 ? (
            <div className="cmd-palette-empty">
              Nessun risultato per &quot;{query}&quot;. Prova a cercare una scheda, un PDF o scrivi un promemoria.
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === activeIndex;
              const isHovered = idx === hoveredIndex && !isSelected;
              const showGroupHeader = isIde && (idx === 0 || filteredItems[idx - 1].group !== item.group);

              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div className="cmd-palette-group-heading" role="presentation">
                      {item.group}
                    </div>
                  )}
                  <button
                    ref={el => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    className={`cmd-palette-item ${isSelected ? 'is-active' : ''} ${
                      isHovered ? 'is-hovered' : ''
                    }`}
                    aria-selected={isSelected}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => runItem(item)}
                  >
                    <span className="cmd-palette-item-icon" data-group={item.group}>
                      {isIde ? renderIdeCommandIcon(item) : item.icon}
                    </span>
                    <div className="cmd-palette-item-text">
                      <span className="cmd-palette-item-title">{item.title}</span>
                      <span className="cmd-palette-item-sub">{item.subtitle}</span>
                    </div>
                    {isSelected && <kbd className="cmd-palette-enter-badge">↵ Invio</kbd>}
                    {item.shortcut ? (
                      <kbd className="cmd-palette-item-group is-shortcut">{item.shortcut}</kbd>
                    ) : !isIde ? (
                      <span className="cmd-palette-item-group">{item.group}</span>
                    ) : null}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="cmd-palette-footer">
          {isIde ? (
            <>
              <span><kbd>↑↓</kbd> Naviga</span>
              <span><kbd>↵</kbd> Esegui</span>
              <span><kbd>&gt;u</kbd> Materie</span>
              <span><kbd>ESC</kbd> Chiudi</span>
            </>
          ) : (
            <>
              <span>↑↓ Selezione (Indaco)</span>
              <span>🖱️ Hover Mouse (Turchese)</span>
              <span>↵ Esegui</span>
              <span>Ctrl+K Chiudi</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
