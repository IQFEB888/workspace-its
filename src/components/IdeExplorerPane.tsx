import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PageItem } from '../types';
import { groupPagesByFolder, reorderIdeFolders } from '../utils/ideTheme';

interface IdeExplorerPaneProps {
  pages: PageItem[];
  extraFolders?: string[];
  activePageId: string;
  activeTab: 'notes' | 'materials' | 'calendar';
  workspaceMode: 'personal' | 'shared';
  materialsCount: number;
  calendarEventsCount: number;
  isStudyReviewOpen: boolean;
  isMindMapOpen: boolean;
  isCollapsed?: boolean;
  hideWindowHeader?: boolean;
  editingPageId?: string | null;
  setEditingPageId?: (id: string | null) => void;
  onSavePageName?: (pageId: string, newName: string) => void;
  editingFolderName?: string | null;
  setEditingFolderName?: (name: string | null) => void;
  onSaveFolderName?: (oldName: string, newName: string) => void;
  onHeaderDragStart?: (e: React.DragEvent) => void;
  onHeaderDragEnd?: () => void;
  onToggleCollapse?: () => void;
  onClosePane?: () => void;
  onSelectPage: (pageId: string) => void;
  onAddNewPage: (folderName?: string) => void;
  onCreateFolder?: () => void;
  onMovePageToFolder?: (pageId: string, folderName: string | undefined) => void;
  onReorderFolders?: (nextOrder: string[]) => void;
  onDeleteFolder?: (folderName: string) => void;
  onRenamePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onOpenAddMaterial: () => void;
  onUploadFiles?: (files: FileList | File[]) => void;
  onSelectCenterTab: (tab: 'notes' | 'materials' | 'calendar') => void;
  onOpenStudyReview: () => void;
  onOpenMindMap: () => void;
  onOpenWeather: () => void;
  onOpenWidgetsSettings: () => void;
  onToggleWorkspaceMode: () => void;
}

type DraggedExplorerItem =
  | { kind: 'note'; id: string; label: string; fromFolder?: string }
  | { kind: 'folder'; name: string };

type ExplorerDropTarget =
  | { kind: 'folder-into'; folderName: string }
  | { kind: 'root' }
  | { kind: 'folder-reorder'; folderName: string; position: 'before' | 'after' };

function createExplorerDragGhost(label: string, kind: 'note' | 'folder'): HTMLElement {
  const isLight = document.body.classList.contains('ide-theme-light');
  const ghost = document.createElement('div');
  ghost.className = 'ide-explorer-drag-ghost';
  ghost.style.position = 'fixed';
  ghost.style.top = '-9999px';
  ghost.style.left = '-9999px';
  ghost.style.zIndex = '99999';
  ghost.style.display = 'inline-flex';
  ghost.style.alignItems = 'center';
  ghost.style.gap = '7px';
  ghost.style.padding = '6px 12px';
  ghost.style.borderRadius = '6px';
  ghost.style.fontFamily = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  ghost.style.fontSize = '12px';
  ghost.style.fontWeight = '600';
  ghost.style.maxWidth = '240px';
  ghost.style.whiteSpace = 'nowrap';
  ghost.style.overflow = 'hidden';
  ghost.style.textOverflow = 'ellipsis';
  ghost.style.pointerEvents = 'none';
  ghost.style.background = isLight ? '#ffffff' : '#252526';
  ghost.style.color = isLight ? '#0f172a' : '#f8fafc';
  ghost.style.border = `1.5px solid ${isLight ? '#2563eb' : '#3b82f6'}`;
  ghost.style.boxShadow = isLight
    ? '0 10px 26px rgba(15, 23, 42, 0.2), 0 0 0 3px rgba(37, 99, 235, 0.14)'
    : '0 12px 28px rgba(0, 0, 0, 0.65), 0 0 0 3px rgba(59, 130, 246, 0.22)';

  const badge = document.createElement('span');
  badge.style.display = 'inline-flex';
  badge.style.alignItems = 'center';
  badge.style.color = kind === 'folder' ? '#f59e0b' : isLight ? '#2563eb' : '#60a5fa';
  badge.innerHTML =
    kind === 'folder'
      ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>'
      : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';

  const text = document.createElement('span');
  text.textContent = label;
  text.style.overflow = 'hidden';
  text.style.textOverflow = 'ellipsis';

  ghost.appendChild(badge);
  ghost.appendChild(text);
  document.body.appendChild(ghost);
  return ghost;
}

export const IdeExplorerPane: React.FC<IdeExplorerPaneProps> = ({
  pages,
  extraFolders = [],
  activePageId,
  activeTab,
  workspaceMode,
  materialsCount,
  calendarEventsCount,
  isStudyReviewOpen,
  isMindMapOpen,
  isCollapsed = false,
  hideWindowHeader = false,
  editingPageId,
  setEditingPageId,
  onSavePageName,
  editingFolderName,
  setEditingFolderName,
  onSaveFolderName,
  onHeaderDragStart,
  onHeaderDragEnd,
  onToggleCollapse,
  onClosePane,
  onSelectPage,
  onAddNewPage,
  onCreateFolder,
  onMovePageToFolder,
  onReorderFolders,
  onDeleteFolder,
  onRenamePage,
  onDeletePage,
  onOpenAddMaterial,
  onUploadFiles,
  onSelectCenterTab,
  onOpenStudyReview,
  onOpenMindMap,
  onOpenWeather,
  onOpenWidgetsSettings,
  onToggleWorkspaceMode
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [draggedItem, setDraggedItem] = useState<DraggedExplorerItem | null>(null);
  const [dropTarget, setDropTarget] = useState<ExplorerDropTarget | null>(null);
  const [isExternalFileDragOver, setIsExternalFileDragOver] = useState(false);
  const cancelInlineEditRef = useRef<boolean>(false);
  const folderClickTimerRef = useRef<number | null>(null);

  const canDragNotes = true;
  const canMoveNotesToFolder = workspaceMode === 'personal' && !!onMovePageToFolder;
  const canDragFolders = workspaceMode === 'personal' && !!onReorderFolders && !searchQuery.trim();

  // Apply global grabbing cursor while actively dragging a file or folder
  useEffect(() => {
    if (draggedItem) {
      document.body.classList.add('ide-explorer-dragging');
    } else {
      document.body.classList.remove('ide-explorer-dragging');
    }
    return () => {
      document.body.classList.remove('ide-explorer-dragging');
    };
  }, [draggedItem]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        (p.folder && p.folder.toLowerCase().includes(q))
    );
  }, [pages, searchQuery]);

  const { folders, rootPages } = useMemo(
    () => groupPagesByFolder(filteredPages, searchQuery.trim() ? [] : extraFolders),
    [filteredPages, extraFolders, searchQuery]
  );

  const clearDragState = () => {
    setDraggedItem(null);
    setDropTarget(null);
  };

  // Collapsed sleek vertical rail (42px)
  if (isCollapsed && !hideWindowHeader) {
    return (
      <aside className="ide-explorer-rail" aria-label="Explorer compresso">
        <button
          type="button"
          className="ide-rail-btn"
          onClick={onToggleCollapse}
          title="Espandi Explorer"
          aria-label="Espandi Explorer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <line x1="9" y1="3" x2="9" y2="21" />
            <polyline points="13 9 16 12 13 15" />
          </svg>
        </button>
        <button
          type="button"
          className="ide-rail-btn"
          onClick={onToggleCollapse}
          title="Apri Appunti Explorer"
          style={{ color: '#f59e0b' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        <button
          type="button"
          className="ide-rail-btn"
          onClick={() => onAddNewPage()}
          title="Nuova scheda appunti"
          aria-label="Nuova scheda appunti"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <div className="ide-rail-spacer" />
        <button
          type="button"
          className={`ide-rail-btn ${activeTab === 'materials' ? 'is-active' : ''}`}
          onClick={() => onSelectCenterTab(activeTab === 'materials' ? 'notes' : 'materials')}
          title="Materiali & Slide"
          aria-label="Materiali e Slide"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </button>
        <button
          type="button"
          className={`ide-rail-btn ${activeTab === 'calendar' ? 'is-active' : ''}`}
          onClick={() => onSelectCenterTab(activeTab === 'calendar' ? 'notes' : 'calendar')}
          title="Calendario"
          aria-label="Calendario"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </button>
        <button
          type="button"
          className={`ide-rail-btn ${isStudyReviewOpen ? 'is-active' : ''}`}
          onClick={onOpenStudyReview}
          title="Flashcard & Quiz"
          aria-label="Flashcard e Quiz"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
        </button>
        <button
          type="button"
          className={`ide-rail-btn ${isMindMapOpen ? 'is-active' : ''}`}
          onClick={onOpenMindMap}
          title="Mappa Interattiva"
          aria-label="Mappa Interattiva"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <circle cx="12" cy="5" r="3" />
            <circle cx="5" cy="19" r="3" />
            <circle cx="19" cy="19" r="3" />
            <line x1="10.5" y1="7.5" x2="6.5" y2="16.5" />
            <line x1="13.5" y1="7.5" x2="17.5" y2="16.5" />
          </svg>
        </button>
      </aside>
    );
  }

  const renderPageRow = (page: PageItem, nested = false) => {
    const isSelected = activeTab === 'notes' && page.id === activePageId;
    const isBeingDragged = draggedItem?.kind === 'note' && draggedItem.id === page.id;

    return (
      <div
        key={page.id}
        role="listitem"
        draggable={canDragNotes}
        onDragStart={e => {
          if (!canDragNotes) return;
          e.stopPropagation();
          setDraggedItem({
            kind: 'note',
            id: page.id,
            label: page.name,
            fromFolder: page.folder
          });
          e.dataTransfer.setData('application/x-ws-note-id', page.id);
          e.dataTransfer.setData(
            'application/x-ws-chat-attach',
            JSON.stringify({ kind: 'note', id: page.id, name: page.name })
          );
          e.dataTransfer.setData('text/plain', page.name);
          e.dataTransfer.effectAllowed = 'copyMove';

          const ghost = createExplorerDragGhost(page.name, 'note');
          try {
            e.dataTransfer.setDragImage(ghost, 18, 16);
          } catch {
            // Fallback to native drag image
          }
          requestAnimationFrame(() => {
            if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
          });
        }}
        onDragEnd={clearDragState}
        className={`ide-explorer-row ${isSelected ? 'is-active' : ''} ${nested ? 'is-nested' : ''} ${
          canDragNotes ? 'is-draggable' : ''
        } ${isBeingDragged ? 'is-dragging' : ''}`}
      >
        {canDragNotes && (
          <span className="ide-explorer-drag-handle" aria-hidden="true" title="Trascina in una cartella o nella Chat AI">
            ⋮⋮
          </span>
        )}
        {editingPageId === page.id ? (
          <input
            type="text"
            className="ide-explorer-inline-input"
            defaultValue={page.name}
            autoFocus
            onClick={e => e.stopPropagation()}
            onFocus={e => {
              cancelInlineEditRef.current = false;
              e.target.select();
            }}
            onBlur={e => {
              if (!cancelInlineEditRef.current) {
                const val = e.target.value.trim();
                if (val && val !== page.name && onSavePageName) {
                  onSavePageName(page.id, val);
                }
              }
              cancelInlineEditRef.current = false;
              setEditingPageId?.(null);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancelInlineEditRef.current = true;
                setEditingPageId?.(null);
              }
            }}
          />
        ) : (
          <button
            type="button"
            className="ide-explorer-row-main"
            onClick={() => {
              onSelectCenterTab('notes');
              onSelectPage(page.id);
            }}
            onDoubleClick={e => {
              e.stopPropagation();
              if (setEditingPageId) {
                setEditingPageId(page.id);
              } else {
                onRenamePage(page.id);
              }
            }}
            title={`${page.name} (Doppio click per rinominare)`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="ide-explorer-file-icon"
              aria-hidden="true"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <span className="ide-explorer-row-name">{page.name}</span>
          </button>
        )}
        <div className="ide-explorer-row-actions">
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              if (setEditingPageId) {
                setEditingPageId(page.id);
              } else {
                onRenamePage(page.id);
              }
            }}
            title="Rinomina scheda"
            aria-label={`Rinomina ${page.name}`}
          >
            ✎
          </button>
          {pages.length > 1 && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onDeletePage(page.id);
              }}
              title="Elimina scheda"
              aria-label={`Elimina ${page.name}`}
            >
              ✕
            </button>
          )}
        </div>
      </div>
    );
  };

  const isDraggingNote = draggedItem?.kind === 'note' && canMoveNotesToFolder;
  const isDraggingFolder = draggedItem?.kind === 'folder';
  const isRootDropActive = dropTarget?.kind === 'root';

  const hasExternalFiles = (dt: DataTransfer) =>
    Array.from(dt.types || []).includes('Files') &&
    !Array.from(dt.types || []).includes('application/x-ws-note-id') &&
    !Array.from(dt.types || []).includes('application/x-ws-folder-name');

  return (
    <aside
      className={`ide-explorer-pane ${isExternalFileDragOver ? 'is-file-drop-active' : ''}`}
      aria-label="Explorer Appunti"
      onDragOver={e => {
        if (!onUploadFiles || !hasExternalFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        if (!isExternalFileDragOver) setIsExternalFileDragOver(true);
      }}
      onDragLeave={e => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsExternalFileDragOver(false);
      }}
      onDrop={e => {
        if (!onUploadFiles || !hasExternalFiles(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        setIsExternalFileDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {isExternalFileDragOver && (
        <div className="ide-explorer-file-drop-overlay" aria-hidden="true">
          <div className="ide-explorer-file-drop-card">
            <span className="ide-file-drop-icon">📂</span>
            <strong>Rilascia per caricare</strong>
            <span>PDF, DOCX, PPTX o immagini</span>
          </div>
        </div>
      )}
      {/* Draggable Monospace Window Header */}
      {!hideWindowHeader && (
        <div
          className="ide-pane-header ide-draggable-header"
          draggable={!!onHeaderDragStart}
          onDragStart={onHeaderDragStart}
          onDragEnd={onHeaderDragEnd}
          title="Trascina per spostare, impilare o unire come scheda"
        >
          <div className="ide-pane-header-left">
            <span className="ide-grip-dots" aria-hidden="true">⋮⋮</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
            <span className="ide-pane-title">EXPLORER</span>
          </div>
          <div className="ide-pane-header-actions">
            {onToggleCollapse && (
              <button
                type="button"
                className="ide-pane-icon-btn"
                onClick={onToggleCollapse}
                title="Comprimi Explorer"
                aria-label="Comprimi Explorer"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                  <polyline points="15 9 12 12 15 15" />
                </svg>
              </button>
            )}
            {onClosePane && (
              <button
                type="button"
                className="ide-pane-icon-btn"
                onClick={onClosePane}
                title="Chiudi finestra Explorer"
                aria-label="Chiudi Explorer"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search + Quick Action Icons Row (Note, Folder, Upload, Rooms) */}
      <div className="ide-explorer-search-bar">
        <div className="ide-explorer-search-input-wrap">
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cerca appunti..."
            aria-label="Cerca appunti nell'explorer"
          />
          {searchQuery && (
            <button
              type="button"
              className="ide-search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Pulisci ricerca"
            >
              ✕
            </button>
          )}
        </div>

        <button
          type="button"
          className="ide-explorer-icon-btn"
          onClick={() => onAddNewPage()}
          title="Nuova scheda appunti"
          aria-label="Nuova scheda appunti"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        </button>

        {workspaceMode === 'personal' && onCreateFolder && (
          <button
            type="button"
            className="ide-explorer-icon-btn"
            onClick={onCreateFolder}
            title="Crea Nuova Cartella"
            aria-label="Crea Nuova Cartella"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" />
              <line x1="9" y1="14" x2="15" y2="14" />
            </svg>
          </button>
        )}

        <button
          type="button"
          className="ide-explorer-icon-btn"
          onClick={onOpenAddMaterial}
          title="Carica materiale PDF o link"
          aria-label="Carica materiale"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </button>

        <button
          type="button"
          className={`ide-explorer-icon-btn ${workspaceMode === 'shared' ? 'is-active' : ''}`}
          onClick={onToggleWorkspaceMode}
          title={workspaceMode === 'shared' ? 'Torna a Personale' : 'Passa a Stanze di Gruppo'}
          aria-label="Cambia modalità Personale o Stanze di Gruppo"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </button>
      </div>

      {/* Notes & Folders Tree List */}
      <div
        className={`ide-explorer-list ${isDraggingNote ? 'is-drag-session' : ''} ${
          isDraggingFolder ? 'is-folder-drag-session' : ''
        } ${isRootDropActive ? 'is-root-drop' : ''}`}
        role="list"
        onDragOver={e => {
          if (!isDraggingNote) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          setDropTarget({ kind: 'root' });
        }}
        onDragLeave={e => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          if (dropTarget?.kind === 'root') setDropTarget(null);
        }}
        onDrop={e => {
          const noteId =
            e.dataTransfer.getData('application/x-ws-note-id') ||
            (draggedItem?.kind === 'note' ? draggedItem.id : '');
          if (noteId && onMovePageToFolder) {
            e.preventDefault();
            onMovePageToFolder(noteId, undefined);
          }
          clearDragState();
        }}
      >
        {/* Dedicated Root Drop-Zone Banner when dragging a nested note */}
        {isDraggingNote && draggedItem.fromFolder && (
          <div
            className={`ide-explorer-root-dropzone ${isRootDropActive ? 'is-active-drop' : ''}`}
            onDragOver={e => {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = 'move';
              setDropTarget({ kind: 'root' });
            }}
            onDrop={e => {
              e.preventDefault();
              e.stopPropagation();
              const noteId = e.dataTransfer.getData('application/x-ws-note-id') || draggedItem.id;
              if (noteId && onMovePageToFolder) {
                onMovePageToFolder(noteId, undefined);
              }
              clearDragState();
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <polyline points="9 14 4 9 9 4" />
              <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
            </svg>
            <span>Rilascia qui per spostare nella Root</span>
          </div>
        )}

        {/* Folders */}
        {folders.map(folder => {
          const isOpen = !collapsedFolders[folder.name];
          const isNoteDropTarget =
            dropTarget?.kind === 'folder-into' && dropTarget.folderName === folder.name;
          const isFolderDragging =
            draggedItem?.kind === 'folder' && draggedItem.name === folder.name;
          const isDropBefore =
            dropTarget?.kind === 'folder-reorder' &&
            dropTarget.folderName === folder.name &&
            dropTarget.position === 'before';
          const isDropAfter =
            dropTarget?.kind === 'folder-reorder' &&
            dropTarget.folderName === folder.name &&
            dropTarget.position === 'after';

          return (
            <div
              key={folder.name}
              className={`ide-explorer-folder-group ${isNoteDropTarget ? 'is-drop-target' : ''} ${
                isFolderDragging ? 'is-dragging' : ''
              } ${isDropBefore ? 'is-drop-before' : ''} ${isDropAfter ? 'is-drop-after' : ''}`}
              onDragOver={e => {
                if (isDraggingNote) {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  setDropTarget({ kind: 'folder-into', folderName: folder.name });
                } else if (isDraggingFolder && draggedItem.name !== folder.name) {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  const rect = e.currentTarget.getBoundingClientRect();
                  const position = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
                  setDropTarget({ kind: 'folder-reorder', folderName: folder.name, position });
                }
              }}
              onDragLeave={e => {
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                if (
                  (dropTarget?.kind === 'folder-into' && dropTarget.folderName === folder.name) ||
                  (dropTarget?.kind === 'folder-reorder' && dropTarget.folderName === folder.name)
                ) {
                  setDropTarget(null);
                }
              }}
              onDrop={e => {
                const noteId =
                  e.dataTransfer.getData('application/x-ws-note-id') ||
                  (draggedItem?.kind === 'note' ? draggedItem.id : '');
                const srcFolder =
                  e.dataTransfer.getData('application/x-ws-folder-name') ||
                  (draggedItem?.kind === 'folder' ? draggedItem.name : '');

                if (noteId && onMovePageToFolder) {
                  e.preventDefault();
                  e.stopPropagation();
                  onMovePageToFolder(noteId, folder.name);
                  setCollapsedFolders(prev => ({ ...prev, [folder.name]: false }));
                } else if (srcFolder && srcFolder !== folder.name && onReorderFolders) {
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const position = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
                  const currentNames = folders.map(f => f.name);
                  const nextOrder = reorderIdeFolders(currentNames, srcFolder, folder.name, position);
                  onReorderFolders(nextOrder);
                }
                clearDragState();
              }}
            >
              <div
                className={`ide-explorer-folder-header ${canDragFolders ? 'is-draggable' : ''}`}
                draggable={canDragFolders}
                onDragStart={e => {
                  if (!canDragFolders) return;
                  e.stopPropagation();
                  setDraggedItem({ kind: 'folder', name: folder.name });
                  e.dataTransfer.setData('application/x-ws-folder-name', folder.name);
                  e.dataTransfer.setData('text/plain', folder.name);
                  e.dataTransfer.effectAllowed = 'move';

                  const ghost = createExplorerDragGhost(folder.name, 'folder');
                  try {
                    e.dataTransfer.setDragImage(ghost, 18, 16);
                  } catch {
                    // Fallback to native drag image
                  }
                  requestAnimationFrame(() => {
                    if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
                  });
                }}
                onDragEnd={clearDragState}
              >
                {canDragFolders && (
                  <span className="ide-explorer-drag-handle" aria-hidden="true" title="Trascina per riordinare la cartella">
                    ⋮⋮
                  </span>
                )}
                {editingFolderName === folder.name ? (
                  <input
                    type="text"
                    className="ide-explorer-inline-input"
                    defaultValue={folder.name}
                    autoFocus
                    onClick={e => e.stopPropagation()}
                    onFocus={e => {
                      cancelInlineEditRef.current = false;
                      e.target.select();
                    }}
                    onBlur={e => {
                      if (!cancelInlineEditRef.current) {
                        const val = e.target.value.trim();
                        if (val && val !== folder.name && onSaveFolderName) {
                          onSaveFolderName(folder.name, val);
                        }
                      }
                      cancelInlineEditRef.current = false;
                      setEditingFolderName?.(null);
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelInlineEditRef.current = true;
                        setEditingFolderName?.(null);
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="ide-explorer-folder-toggle"
                    onClick={() => {
                      if (folderClickTimerRef.current) {
                        window.clearTimeout(folderClickTimerRef.current);
                      }
                      folderClickTimerRef.current = window.setTimeout(() => {
                        setCollapsedFolders(prev => ({ ...prev, [folder.name]: !prev[folder.name] }));
                        folderClickTimerRef.current = null;
                      }, 180);
                    }}
                    onDoubleClick={e => {
                      e.stopPropagation();
                      if (folderClickTimerRef.current) {
                        window.clearTimeout(folderClickTimerRef.current);
                        folderClickTimerRef.current = null;
                      }
                      setEditingFolderName?.(folder.name);
                    }}
                    title={`${folder.name} (Doppio click per rinominare)`}
                  >
                    <span className="ide-explorer-folder-caret">{isOpen ? '▾' : '▸'}</span>
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                    </svg>
                    <span className="ide-explorer-folder-name">{folder.name}</span>
                    {isNoteDropTarget ? (
                      <span className="ide-explorer-drop-badge">Rilascia qui</span>
                    ) : (
                      <span className="ide-explorer-folder-count">{folder.pages.length}</span>
                    )}
                  </button>
                )}
                <div className="ide-explorer-folder-actions">
                  {setEditingFolderName && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setEditingFolderName(folder.name);
                      }}
                      title={`Rinomina cartella ${folder.name}`}
                      aria-label={`Rinomina cartella ${folder.name}`}
                    >
                      ✎
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onAddNewPage(folder.name);
                    }}
                    title={`Nuova nota in ${folder.name}`}
                    aria-label={`Nuova nota in ${folder.name}`}
                  >
                    +
                  </button>
                  {onDeleteFolder && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        onDeleteFolder(folder.name);
                      }}
                      title={`Rimuovi cartella ${folder.name} (le note restano nella root)`}
                      aria-label={`Rimuovi cartella ${folder.name}`}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              {isOpen && (
                <div className="ide-explorer-folder-children">
                  {folder.pages.length === 0 ? (
                    <div className="ide-explorer-folder-empty">
                      {isNoteDropTarget ? 'Rilascia per inserire qui' : 'Trascina qui una nota...'}
                    </div>
                  ) : (
                    folder.pages.map(p => renderPageRow(p, true))
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Root Notes */}
        {folders.length === 0 && rootPages.length === 0 ? (
          <div className="ide-explorer-empty">
            {searchQuery ? 'Nessuna scheda trovata.' : 'Nessuna scheda in questa materia.'}
          </div>
        ) : (
          rootPages.map(page => renderPageRow(page, false))
        )}
      </div>

      {/* Compact Study Tools Footer Dock inside Explorer */}
      <div className="ide-explorer-tools-dock">
        <div className="ide-explorer-section-label">STRUMENTI STUDIO</div>
        <button
          type="button"
          className={`ide-explorer-tool-btn ${activeTab === 'materials' ? 'is-active' : ''}`}
          onClick={() => onSelectCenterTab(activeTab === 'materials' ? 'notes' : 'materials')}
        >
          <span className="ide-explorer-tool-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span>Materiali &amp; Slide</span>
          </span>
          <span className="ide-explorer-count">{materialsCount}</span>
        </button>
        <button
          type="button"
          className={`ide-explorer-tool-btn ${activeTab === 'calendar' ? 'is-active' : ''}`}
          onClick={() => onSelectCenterTab(activeTab === 'calendar' ? 'notes' : 'calendar')}
        >
          <span className="ide-explorer-tool-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>Calendario</span>
          </span>
          <span className="ide-explorer-count">{calendarEventsCount}</span>
        </button>
        <button
          type="button"
          className={`ide-explorer-tool-btn ${isStudyReviewOpen ? 'is-active' : ''}`}
          onClick={onOpenStudyReview}
        >
          <span className="ide-explorer-tool-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            <span>Flashcard &amp; Quiz</span>
          </span>
        </button>
        <button
          type="button"
          className={`ide-explorer-tool-btn ${isMindMapOpen ? 'is-active' : ''}`}
          onClick={onOpenMindMap}
        >
          <span className="ide-explorer-tool-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <circle cx="12" cy="5" r="3" />
              <circle cx="5" cy="19" r="3" />
              <circle cx="19" cy="19" r="3" />
              <line x1="10.5" y1="7.5" x2="6.5" y2="16.5" />
              <line x1="13.5" y1="7.5" x2="17.5" y2="16.5" />
            </svg>
            <span>Mappa Interattiva</span>
          </span>
        </button>
        <div className="ide-explorer-mini-footer">
          <button type="button" onClick={onOpenWeather} title="Previsioni Meteo">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2" />
              <path d="M12 20v2" />
              <path d="M4.93 4.93l1.41 1.41" />
              <path d="M17.66 17.66l1.41 1.41" />
              <path d="M2 12h2" />
              <path d="M20 12h2" />
            </svg>
            <span>Meteo</span>
          </button>
          <button type="button" onClick={onOpenWidgetsSettings} title="Gestisci Widget">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
            </svg>
            <span>Widget</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
