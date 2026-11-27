import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RULER_STATE,
  RULER_THICKNESS,
  buildEnhancedSvgElementString,
  constrainLineAngle,
  normalizeAngleDeg,
  smoothDrawingPoints,
  snapPointToRuler
} from './drawingTools';

test('normalizeAngleDeg wraps angles into (-180, 180]', () => {
  assert.equal(normalizeAngleDeg(0), 0);
  assert.equal(normalizeAngleDeg(375), 15);
  assert.equal(normalizeAngleDeg(-195), 165);
  assert.equal(normalizeAngleDeg(Number.NaN), 0);
});

test('smoothDrawingPoints stabilizes jitter while preserving start and end endpoints', () => {
  const jittery = [
    { x: 0, y: 0 },
    { x: 10, y: 20 },
    { x: 20, y: 0 },
    { x: 30, y: 20 },
    { x: 40, y: 0 }
  ];
  const smoothed = smoothDrawingPoints(jittery, 0.35);
  assert.equal(smoothed.length, jittery.length);
  assert.deepEqual(smoothed[0], jittery[0]);
  assert.deepEqual(smoothed[smoothed.length - 1], jittery[jittery.length - 1]);
  assert.ok(smoothed[1].y < jittery[1].y, 'Smoothed intermediate point should dampen spike');
});

test('snapPointToRuler snaps nearby points to horizontal ruler top edge and ignores distant points', () => {
  const ruler = { ...DEFAULT_RULER_STATE, visible: true, x: 300, y: 200, angleDeg: 0, length: 300 };
  const topEdgeY = ruler.y - RULER_THICKNESS / 2;

  const near = snapPointToRuler({ x: 320, y: topEdgeY - 8 }, ruler, 24);
  assert.equal(near.snapped, true);
  assert.equal(Math.round(near.point.x), 320);
  assert.equal(Math.round(near.point.y), topEdgeY - 1);

  const far = snapPointToRuler({ x: 320, y: 500 }, ruler, 24);
  assert.equal(far.snapped, false);
  assert.deepEqual(far.point, { x: 320, y: 500 });
});

test('constrainLineAngle snaps endpoints to 15-degree increments', () => {
  const snappedHorizontal = constrainLineAngle({ x: 0, y: 0 }, { x: 100, y: 6 });
  assert.ok(Math.abs(snappedHorizontal.y) < 0.01);
  assert.ok(snappedHorizontal.x > 99);

  const snapped45 = constrainLineAngle({ x: 0, y: 0 }, { x: 100, y: 92 });
  assert.ok(Math.abs(snapped45.x - snapped45.y) < 0.1);
});

test('buildEnhancedSvgElementString renders smooth bezier, circle, triangle, dashed, and filled shapes', () => {
  const smoothSvg = buildEnhancedSvgElementString(
    'smooth',
    [
      { x: 10, y: 10 },
      { x: 30, y: 25 },
      { x: 60, y: 15 }
    ],
    '#38bdf8',
    3,
    { dashed: true }
  );
  assert.ok(smoothSvg.includes('<path '));
  assert.ok(smoothSvg.includes(' Q '));
  assert.ok(smoothSvg.includes('stroke-dasharray='));

  const circleSvg = buildEnhancedSvgElementString(
    'circle',
    [
      { x: 10, y: 10 },
      { x: 110, y: 60 }
    ],
    '#f59e0b',
    4,
    { filled: true, shiftKey: true }
  );
  assert.ok(circleSvg.includes('<ellipse '));
  assert.ok(circleSvg.includes('rx="50.0" ry="50.0"'));
  assert.ok(circleSvg.includes('fill="#f59e0b33"'));

  const triSvg = buildEnhancedSvgElementString(
    'triangle',
    [
      { x: 0, y: 0 },
      { x: 100, y: 80 }
    ],
    '#22c55e',
    2,
    { filled: true }
  );
  assert.ok(triSvg.includes('<polygon '));
  assert.ok(triSvg.includes('points="50.0,0.0 100.0,80.0 0.0,80.0"'));
});
