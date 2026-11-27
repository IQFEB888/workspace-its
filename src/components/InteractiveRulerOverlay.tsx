import React, { useRef, useState } from 'react';
import { RULER_THICKNESS, RulerState, normalizeAngleDeg } from '../utils/drawingTools';

interface InteractiveRulerOverlayProps {
  ruler: RulerState;
  onChange: (next: RulerState) => void;
  onClose: () => void;
}

export const InteractiveRulerOverlay: React.FC<InteractiveRulerOverlayProps> = ({
  ruler,
  onChange,
  onClose
}) => {
  const dragModeRef = useRef<'move' | 'rotate' | null>(null);
  const startPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startRulerRef = useRef<RulerState>(ruler);
  const [isEditingAngle, setIsEditingAngle] = useState(false);
  const [angleDraft, setAngleDraft] = useState(String(Math.round(ruler.angleDeg)));

  if (!ruler.visible) return null;

  const handleMovePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('.ruler-rotate-handle')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    dragModeRef.current = 'move';
    startPointerRef.current = { x: e.clientX, y: e.clientY };
    startRulerRef.current = ruler;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMovePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragModeRef.current !== 'move') return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.clientX - startPointerRef.current.x;
    const dy = e.clientY - startPointerRef.current.y;
    onChange({
      ...startRulerRef.current,
      x: Math.round(startRulerRef.current.x + dx),
      y: Math.round(startRulerRef.current.y + dy)
    });
  };

  const handleRotatePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragModeRef.current = 'rotate';
    startRulerRef.current = ruler;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleRotatePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragModeRef.current !== 'rotate') return;
    e.preventDefault();
    e.stopPropagation();
    const host = e.currentTarget.closest('.interactive-ruler-layer') as HTMLElement | null;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const rad = Math.atan2(py - startRulerRef.current.y, px - startRulerRef.current.x);
    let deg = (rad * 180) / Math.PI;
    if (e.shiftKey) {
      deg = Math.round(deg / 15) * 15;
    }
    onChange({
      ...startRulerRef.current,
      angleDeg: normalizeAngleDeg(deg)
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragModeRef.current) return;
    e.stopPropagation();
    dragModeRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const tickCount = Math.floor(ruler.length / 10);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i);

  const commitAngleDraft = () => {
    const parsed = Number(angleDraft.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      onChange({ ...ruler, angleDeg: normalizeAngleDeg(parsed) });
    }
    setIsEditingAngle(false);
  };

  return (
    <div className="interactive-ruler-layer" aria-hidden={false}>
      <div
        className={`interactive-ruler-overlay ${ruler.magnetSnap ? 'is-magnetic' : ''}`}
        role="region"
        aria-label="Righello magnetico interattivo"
        style={{
          width: `${ruler.length}px`,
          height: `${RULER_THICKNESS}px`,
          left: `${ruler.x}px`,
          top: `${ruler.y}px`,
          transform: `translate(-50%, -50%) rotate(${ruler.angleDeg}deg)`
        }}
        onPointerDown={handleMovePointerDown}
        onPointerMove={handleMovePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={e => {
          e.stopPropagation();
          onChange({ ...ruler, angleDeg: 0 });
        }}
        title="Trascina per spostare il righello · Doppio click per azzerare l'angolo"
      >
        <svg
          className="ruler-ticks-svg"
          width={ruler.length}
          height={RULER_THICKNESS}
          viewBox={`0 0 ${ruler.length} ${RULER_THICKNESS}`}
          aria-hidden="true"
        >
          {ticks.map(i => {
            const x = i * 10;
            const isMajor = i % 5 === 0;
            const len = isMajor ? 10 : 5;
            return (
              <g key={i}>
                <line x1={x} y1={0} x2={x} y2={len} stroke="currentColor" strokeWidth={isMajor ? 1.2 : 0.8} opacity={isMajor ? 0.78 : 0.45} />
                <line x1={x} y1={RULER_THICKNESS} x2={x} y2={RULER_THICKNESS - len} stroke="currentColor" strokeWidth={isMajor ? 1.2 : 0.8} opacity={isMajor ? 0.78 : 0.45} />
                {isMajor && i > 0 && i < tickCount && (
                  <text
                    x={x}
                    y={17}
                    textAnchor="middle"
                    fontSize="8"
                    fontFamily="ui-monospace, monospace"
                    fill="currentColor"
                    opacity="0.65"
                  >
                    {i / 5}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="ruler-controls-bar">
          <button
            type="button"
            className={`ruler-ctrl-btn ${ruler.magnetSnap ? 'is-active' : ''}`}
            onClick={e => {
              e.stopPropagation();
              onChange({ ...ruler, magnetSnap: !ruler.magnetSnap });
            }}
            title={ruler.magnetSnap ? 'Aggancio magnetico attivo (clicca per disattivare)' : 'Attiva aggancio magnetico sul bordo'}
            aria-label="Aggancio magnetico righello"
          >
            🧲
          </button>

          <button
            type="button"
            className="ruler-ctrl-btn"
            onClick={e => {
              e.stopPropagation();
              onChange({ ...ruler, angleDeg: normalizeAngleDeg(ruler.angleDeg - 15) });
            }}
            title="Ruota -15°"
            aria-label="Ruota righello di meno 15 gradi"
          >
            −15°
          </button>

          {isEditingAngle ? (
            <input
              type="text"
              className="ruler-angle-input"
              value={angleDraft}
              autoFocus
              aria-label="Angolo righello in gradi"
              onClick={e => e.stopPropagation()}
              onFocus={e => e.target.select()}
              onChange={e => setAngleDraft(e.target.value)}
              onBlur={commitAngleDraft}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitAngleDraft();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setIsEditingAngle(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="ruler-angle-pill"
              onClick={e => {
                e.stopPropagation();
                setAngleDraft(String(Math.round(ruler.angleDeg)));
                setIsEditingAngle(true);
              }}
              title="Clicca per digitare l'angolo in gradi"
              aria-label={`Angolo righello ${Math.round(ruler.angleDeg)} gradi`}
            >
              {Math.round(ruler.angleDeg)}°
            </button>
          )}

          <button
            type="button"
            className="ruler-ctrl-btn"
            onClick={e => {
              e.stopPropagation();
              onChange({ ...ruler, angleDeg: normalizeAngleDeg(ruler.angleDeg + 15) });
            }}
            title="Ruota +15°"
            aria-label="Ruota righello di più 15 gradi"
          >
            +15°
          </button>

          <button
            type="button"
            className="ruler-ctrl-btn ruler-rotate-handle"
            onPointerDown={handleRotatePointerDown}
            onPointerMove={handleRotatePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title="Trascina per ruotare liberamente (Shift per scatti da 15°)"
            aria-label="Ruota righello"
          >
            ↻
          </button>

          <button
            type="button"
            className="ruler-ctrl-btn is-danger"
            onClick={e => {
              e.stopPropagation();
              onClose();
            }}
            title="Nascondi righello"
            aria-label="Chiudi righello"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
};
