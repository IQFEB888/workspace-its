import { DrawingToolType } from '../types';

export interface DrawPoint2D {
  x: number;
  y: number;
}

export interface RulerState {
  visible: boolean;
  x: number;
  y: number;
  angleDeg: number;
  length: number;
  magnetSnap: boolean;
}

export const RULER_THICKNESS = 44;

export const DEFAULT_RULER_STATE: RulerState = {
  visible: false,
  x: 340,
  y: 220,
  angleDeg: 0,
  length: 360,
  magnetSnap: true
};

export interface EnhancedDrawOptions {
  dashed?: boolean;
  filled?: boolean;
  shiftKey?: boolean;
}

export function normalizeAngleDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let n = ((deg % 360) + 360) % 360;
  if (n > 180) n -= 360;
  return Math.round(n * 10) / 10;
}

/**
 * Exponential moving average stabilizer to smooth hand/mouse jitter for the "Tratto Fluido" pen.
 */
export function smoothDrawingPoints(points: DrawPoint2D[], alpha = 0.35): DrawPoint2D[] {
  if (points.length <= 2) return points.map(p => ({ ...p }));
  const clampedAlpha = Math.max(0.1, Math.min(0.95, alpha));
  const out: DrawPoint2D[] = [{ ...points[0] }];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = out[i - 1];
    const curr = points[i];
    out.push({
      x: prev.x + clampedAlpha * (curr.x - prev.x),
      y: prev.y + clampedAlpha * (curr.y - prev.y)
    });
  }
  out.push({ ...points[points.length - 1] });
  return out;
}

/**
 * Projects a pointer coordinate onto the nearest edge of the interactive ruler when within snap distance.
 */
export function snapPointToRuler(
  point: DrawPoint2D,
  ruler: RulerState,
  snapThreshold = 26
): { point: DrawPoint2D; snapped: boolean } {
  if (!ruler.visible) return { point, snapped: false };
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Transform point into ruler local coordinates (origin at ruler center)
  const dx = point.x - ruler.x;
  const dy = point.y - ruler.y;
  const localX = dx * cos + dy * sin;
  const localY = -dx * sin + dy * cos;

  const halfLen = ruler.length / 2 + 12;
  const halfThick = RULER_THICKNESS / 2;

  if (Math.abs(localX) > halfLen) {
    return { point, snapped: false };
  }

  const distTop = Math.abs(localY + halfThick);
  const distBottom = Math.abs(localY - halfThick);
  const minDist = Math.min(distTop, distBottom);

  if (minDist > snapThreshold) {
    return { point, snapped: false };
  }

  const snappedLocalY = distTop <= distBottom ? -halfThick - 1 : halfThick + 1;
  const clampedLocalX = Math.max(-ruler.length / 2, Math.min(ruler.length / 2, localX));

  return {
    point: {
      x: ruler.x + clampedLocalX * cos - snappedLocalY * sin,
      y: ruler.y + clampedLocalX * sin + snappedLocalY * cos
    },
    snapped: true
  };
}

/**
 * Snaps line/arrow endpoint to 15-degree increments when Shift is held.
 */
export function constrainLineAngle(start: DrawPoint2D, end: DrawPoint2D): DrawPoint2D {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return end;
  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 12; // 15 deg
  const snapped = Math.round(angle / step) * step;
  return {
    x: start.x + Math.cos(snapped) * dist,
    y: start.y + Math.sin(snapped) * dist
  };
}

/**
 * Builds an SVG element string supporting all Workspace ITS + khriii drawing tools:
 * pen, smooth, highlighter, line, arrow, rect, circle, triangle, with dashed & fill options.
 */
export function buildEnhancedSvgElementString(
  tool: Exclude<DrawingToolType, 'eraser'>,
  points: DrawPoint2D[],
  color: string,
  strokeWidth: number,
  options: EnhancedDrawOptions = {}
): string {
  if (!points || points.length === 0) return '';
  const strokeId = `stroke_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const dashAttr = options.dashed ? ` stroke-dasharray="${Math.max(6, strokeWidth * 2.2)} ${Math.max(4, strokeWidth * 1.6)}"` : '';
  const fillVal = options.filled ? `${color}33` : 'none';

  if (tool === 'pen' || tool === 'smooth' || tool === 'highlighter') {
    const pts = tool === 'smooth' ? smoothDrawingPoints(points, 0.32) : points;
    if (pts.length === 1) {
      const p = pts[0];
      const r = Math.max(2, strokeWidth / 2);
      const opacity = tool === 'highlighter' ? '0.38' : '1';
      return `<circle id="${strokeId}" data-stroke="true" data-draw-item="true" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${color}" opacity="${opacity}" />`;
    }

    let d: string;
    if (tool === 'smooth' && pts.length >= 3) {
      // Quadratic Bézier midpoint smoothing
      d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
      }
      const last = pts[pts.length - 1];
      d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    } else {
      d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    }

    const width = tool === 'highlighter' ? Math.max(14, strokeWidth * 2.6) : strokeWidth;
    const opacity = tool === 'highlighter' ? '0.36' : '0.96';
    return `<path id="${strokeId}" data-stroke="true" data-draw-item="true" d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"${dashAttr} />`;
  }

  const start = points[0];
  let end = points[points.length - 1];

  if ((tool === 'line' || tool === 'arrow') && options.shiftKey) {
    end = constrainLineAngle(start, end);
  }

  if (tool === 'line') {
    return `<line id="${strokeId}" data-stroke="true" data-draw-item="true" x1="${start.x.toFixed(1)}" y1="${start.y.toFixed(1)}" x2="${end.x.toFixed(1)}" y2="${end.y.toFixed(1)}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round"${dashAttr} />`;
  }

  if (tool === 'rect') {
    let w = Math.max(4, Math.abs(end.x - start.x));
    let h = Math.max(4, Math.abs(end.y - start.y));
    if (options.shiftKey) {
      const side = Math.max(w, h);
      w = side;
      h = side;
    }
    const x = end.x >= start.x ? start.x : start.x - w;
    const y = end.y >= start.y ? start.y : start.y - h;
    return `<rect id="${strokeId}" data-stroke="true" data-draw-item="true" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${fillVal}" stroke="${color}" stroke-width="${strokeWidth}"${dashAttr} />`;
  }

  if (tool === 'circle') {
    let rx = Math.max(2, Math.abs(end.x - start.x) / 2);
    let ry = Math.max(2, Math.abs(end.y - start.y) / 2);
    if (options.shiftKey) {
      const r = Math.max(rx, ry);
      rx = r;
      ry = r;
    }
    const cx = end.x >= start.x ? start.x + rx : start.x - rx;
    const cy = end.y >= start.y ? start.y + ry : start.y - ry;
    return `<ellipse id="${strokeId}" data-stroke="true" data-draw-item="true" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fillVal}" stroke="${color}" stroke-width="${strokeWidth}"${dashAttr} />`;
  }

  if (tool === 'triangle') {
    const x1 = start.x;
    const y1 = start.y;
    const x2 = end.x;
    const y2 = end.y;
    const topX = (x1 + x2) / 2;
    const topY = Math.min(y1, y2);
    const botY = Math.max(y1, y2);
    const leftX = Math.min(x1, x2);
    const rightX = Math.max(x1, x2);
    const ptsAttr = `${topX.toFixed(1)},${topY.toFixed(1)} ${rightX.toFixed(1)},${botY.toFixed(1)} ${leftX.toFixed(1)},${botY.toFixed(1)}`;
    return `<polygon id="${strokeId}" data-stroke="true" data-draw-item="true" points="${ptsAttr}" fill="${fillVal}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linejoin="round"${dashAttr} />`;
  }

  if (tool === 'arrow') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const angle = Math.atan2(dy, dx);
    const headLen = Math.max(10, strokeWidth * 3.2);
    const x1 = end.x - headLen * Math.cos(angle - Math.PI / 6);
    const y1 = end.y - headLen * Math.sin(angle - Math.PI / 6);
    const x2 = end.x - headLen * Math.cos(angle + Math.PI / 6);
    const y2 = end.y - headLen * Math.sin(angle + Math.PI / 6);
    const d = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)} M ${end.x.toFixed(1)} ${end.y.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} M ${end.x.toFixed(1)} ${end.y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return `<path id="${strokeId}" data-stroke="true" data-draw-item="true" d="${d}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} />`;
  }

  return '';
}
