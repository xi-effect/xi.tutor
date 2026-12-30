import { describe, expect, it } from 'vitest';
import {
  buildMathFigureGeometry,
  type MathFigureLabel,
  type MathFigurePoint,
} from '../buildMathFigureGeometry';
import { getMathFigureDefaultProps } from '../../MathFigureShape';
import { MATH_FIGURE_KINDS } from '../kinds';
import { MATH_FIGURE_VISUAL } from '../visualStyles';

describe('buildMathFigureGeometry', () => {
  it('собирает куб с видимыми, скрытыми рёбрами и подписями', () => {
    const geometry = buildMathFigureGeometry({
      w: 280,
      h: 240,
      kind: 'cube',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.visibleEdges).toHaveLength(9);
    expect(geometry.hiddenEdges).toHaveLength(3);
    expect(geometry.labels.map((label) => label.text)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'A₁',
      'B₁',
      'C₁',
      'D₁',
    ]);

    const pad = MATH_FIGURE_VISUAL.figurePad;
    const depth = Math.min(280, 240) * 0.32;
    const frontW = Math.max(24, 280 - depth - pad * 2);
    const vertexA = { x: pad, y: pad + depth };
    const vertexB = { x: pad + frontW, y: pad + depth };
    const vertexA1 = { x: pad + depth, y: pad };
    const labelA = geometry.labels.find((label) => label.text === 'A');
    const labelA1 = geometry.labels.find((label) => label.text === 'A₁');
    const labelC = geometry.labels.find((label) => label.text === 'C');
    const labelB = geometry.labels.find((label) => label.text === 'B');

    expect(labelA?.anchor).toBe('end');
    expect(vertexA.x - (labelA?.x ?? 0)).toBeGreaterThanOrEqual(MATH_FIGURE_VISUAL.labelOffset);
    expect(labelA1?.y).toBeLessThan(vertexA1.y);
    expect(labelC?.anchor).toBe('start');
    expect(labelC?.baseline).toBe('hanging');
    expect(labelB?.anchor).toBe('start');
    expect((labelB?.x ?? 0) - vertexB.x).toBeGreaterThanOrEqual(MATH_FIGURE_VISUAL.labelOffset - 1);
  });

  it('прячет скрытые рёбра и подписи по флагам', () => {
    const geometry = buildMathFigureGeometry({
      w: 280,
      h: 240,
      kind: 'cube',
      showHiddenEdges: false,
      showLabels: false,
      showHeight: false,
    });

    expect(geometry.hiddenEdges).toHaveLength(0);
    expect(geometry.labels).toHaveLength(0);
  });

  it('рисует пирамиду с высотой', () => {
    const geometry = buildMathFigureGeometry({
      w: 260,
      h: 250,
      kind: 'pyramid',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: true,
    });

    expect(geometry.visibleEdges.length).toBeGreaterThan(0);
    expect(geometry.hiddenEdges.length).toBeGreaterThan(0);
    expect(geometry.heightEdges).toHaveLength(1);
    expect(geometry.labels.some((label) => label.text === 'S')).toBe(true);
    expect(geometry.labels.some((label) => label.text === 'H')).toBe(true);

    const apex = { x: 260 / 2, y: MATH_FIGURE_VISUAL.figurePad };
    const s = geometry.labels.find((label) => label.text === 'S');
    expect(s).toBeDefined();
    expect(s?.anchor).toBe('middle');
    expect(s?.y).toBeLessThan(apex.y);
    expect(apex.y - (s?.y ?? 0)).toBeGreaterThanOrEqual(12);
    expect(s?.x).toBeCloseTo(apex.x, 0);
  });

  it('рисует цилиндр эллипсом и дугами', () => {
    const geometry = buildMathFigureGeometry({
      w: 200,
      h: 260,
      kind: 'cylinder',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.ellipses).toHaveLength(1);
    expect(geometry.visibleArcs).toHaveLength(1);
    expect(geometry.hiddenArcs).toHaveLength(1);
    expect(geometry.visibleEdges).toHaveLength(2);
    expect(geometry.visibleArcs[0]?.sweep).toBe(0);
    expect(geometry.hiddenArcs[0]?.sweep).toBe(1);
  });

  it('рисует конус с образующими и основанием', () => {
    const geometry = buildMathFigureGeometry({
      w: 210,
      h: 260,
      kind: 'cone',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: true,
    });

    expect(geometry.visibleEdges).toHaveLength(2);
    expect(geometry.visibleArcs).toHaveLength(1);
    expect(geometry.hiddenArcs).toHaveLength(1);
    expect(geometry.heightEdges).toHaveLength(1);
    expect(geometry.visibleArcs[0]?.sweep).toBe(0);
    expect(geometry.hiddenArcs[0]?.sweep).toBe(1);
    expect(geometry.labels.map((label) => label.text)).toEqual(['S', 'O']);
  });

  it('рисует числовую прямую с делениями от -5 до 5', () => {
    const geometry = buildMathFigureGeometry({
      w: 420,
      h: 88,
      kind: 'number-line',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.hiddenEdges).toHaveLength(0);
    expect(geometry.labels.map((label) => label.text)).toEqual([
      '-5',
      '-4',
      '-3',
      '-2',
      '-1',
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(geometry.visibleEdges.length).toBeGreaterThan(11);
  });

  it('по умолчанию рисует треугольник только с высотой', () => {
    const geometry = buildMathFigureGeometry({
      w: 280,
      h: 230,
      kind: 'triangle',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: true,
    });

    expect(geometry.visibleEdges).toHaveLength(3);
    expect(geometry.heightEdges).toHaveLength(1);
    expect(geometry.medianEdges).toHaveLength(0);
    expect(geometry.bisectorEdges).toHaveLength(0);
    expect(geometry.labels.map((label) => label.text)).toEqual(['A', 'B', 'C', 'H']);
  });

  it('рисует медиану и биссектрису по флагам, подпись L у основания', () => {
    const geometry = buildMathFigureGeometry({
      w: 280,
      h: 230,
      kind: 'triangle',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: true,
      showMedian: true,
      showBisector: true,
    });

    expect(geometry.medianEdges).toHaveLength(1);
    expect(geometry.bisectorEdges).toHaveLength(1);
    const L = geometry.labels.find((label) => label.text === 'L');
    expect(L?.baseline).toBe('hanging');
    expect(geometry.labels.map((label) => label.text)).toEqual(['A', 'B', 'C', 'H', 'M', 'L']);
  });

  it('рисует прямоугольный треугольник с прямым углом и высотой к гипотенузе', () => {
    const geometry = buildMathFigureGeometry({
      w: 260,
      h: 210,
      kind: 'right-triangle',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: true,
    });

    expect(geometry.visibleEdges).toHaveLength(3);
    expect(geometry.heightEdges).toHaveLength(1);
    expect(geometry.marks.length).toBeGreaterThanOrEqual(1);
    expect(geometry.labels.map((label) => label.text)).toEqual(['A', 'B', 'C', 'H']);
  });

  it('рисует куб с квадратной передней гранью и укороченной глубиной', () => {
    const geometry = buildMathFigureGeometry({
      w: 280,
      h: 320,
      kind: 'regular-cube',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: false,
    });
    const length = (index: number) => {
      const segment = geometry.visibleEdges[index];
      if (!segment) throw new Error('missing edge');
      return Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y);
    };

    const frontWidth = length(0);
    const frontHeight = length(1);
    const depth = length(4);
    expect(frontWidth).toBeCloseTo(frontHeight, 5);
    expect(depth).toBeCloseTo(frontWidth / 2, 5);
    expect(geometry.hiddenEdges).toHaveLength(3);
    expect(geometry.labels.map((label) => label.text)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'A₁',
      'B₁',
      'C₁',
      'D₁',
    ]);
  });

  it('рисует шар: пунктир меридиана идёт по дальней стороне и кончается на контуре', () => {
    const geometry = buildMathFigureGeometry({
      w: 280,
      h: 320,
      kind: 'sphere',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: false,
    });
    const outline = geometry.ellipses[0];
    const visible = geometry.visibleCurves[0];
    const hidden = geometry.hiddenCurves[0];
    if (!outline || !visible || !hidden) throw new Error('missing sphere curves');
    const cosA = Math.sqrt(1 - 0.36 * 0.36);
    const north = { x: outline.cx, y: outline.cy - outline.rx * cosA };
    const south = { x: outline.cx, y: outline.cy + outline.rx * cosA };
    const frontEquator = {
      x: outline.cx + outline.rx * 0.5,
      y: outline.cy + outline.rx * Math.sin(Math.PI / 3) * 0.36,
    };
    const backEquator = {
      x: outline.cx - outline.rx * 0.5,
      y: outline.cy - outline.rx * Math.sin(Math.PI / 3) * 0.36,
    };

    expect(outline.rx).toBe(outline.ry);
    expect(geometry.visibleArcs).toHaveLength(1);
    expect(geometry.hiddenArcs).toHaveLength(1);
    expect(geometry.visibleArcs[0]?.ry).toBeCloseTo(outline.rx * 0.36, 5);
    expect(geometry.extraDots).toHaveLength(1);
    expect(geometry.labels.map((label) => label.text)).toEqual(['O']);
    expect(distanceToPolyline(north, visible)).toBeLessThan(1);
    expect(distanceToPolyline(south, hidden)).toBeLessThan(1);
    expect(distanceToPolyline(frontEquator, visible)).toBeLessThan(2);
    expect(distanceToPolyline(frontEquator, hidden)).toBeGreaterThan(outline.rx * 0.45);
    expect(distanceToPolyline(backEquator, hidden)).toBeLessThan(2);
    expect(distanceToPolyline(backEquator, visible)).toBeGreaterThan(outline.rx * 0.45);
    for (const point of [
      visible[0],
      visible[visible.length - 1],
      hidden[0],
      hidden[hidden.length - 1],
    ]) {
      if (!point) throw new Error('missing meridian end');
      const fromCenter = Math.hypot(point.x - outline.cx, point.y - outline.cy);
      expect(fromCenter).toBeCloseTo(outline.rx, 4);
    }
    for (const point of [...visible, ...hidden]) {
      const fromCenter = Math.hypot(point.x - outline.cx, point.y - outline.cy);
      expect(fromCenter).toBeLessThanOrEqual(outline.rx + 0.01);
    }

    const frontOnly = buildMathFigureGeometry({
      w: 280,
      h: 280,
      kind: 'sphere',
      showHiddenEdges: false,
      showLabels: false,
      showHeight: false,
    });
    expect(frontOnly.hiddenArcs).toHaveLength(0);
    expect(frontOnly.hiddenCurves).toHaveLength(0);
    expect(frontOnly.visibleCurves).toHaveLength(1);
    expect(frontOnly.labels).toHaveLength(0);
  });

  it('рисует окружность с радиусом и диаметром', () => {
    const geometry = buildMathFigureGeometry({
      w: 240,
      h: 240,
      kind: 'circle',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.ellipses).toHaveLength(1);
    expect(geometry.ellipses[0]?.rx).toBe(geometry.ellipses[0]?.ry);
    expect(geometry.visibleEdges).toHaveLength(2);
    expect(geometry.labels.map((label) => label.text)).toEqual(['O', 'A', 'B', 'C']);
  });

  it('рисует тригонометрический круг без подписей и с ними', () => {
    const blank = buildMathFigureGeometry({
      w: 480,
      h: 480,
      kind: 'trig-circle',
      showHiddenEdges: false,
      showLabels: false,
      showHeight: false,
    });
    expect(blank.ellipses).toHaveLength(1);
    expect(blank.ellipses[0]?.rx).toBe(blank.ellipses[0]?.ry);
    expect(blank.labels).toHaveLength(0);
    expect(blank.extraDots).toHaveLength(1);
    expect(blank.visibleEdges.length).toBeGreaterThan(10);

    const labeled = buildMathFigureGeometry({
      w: 480,
      h: 480,
      kind: 'trig-circle',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });
    const texts = labeled.labels.map((label) => label.text);
    expect(texts).toContain('0');
    expect(texts).toContain('π/2');
    expect(texts).toContain('π');
    expect(texts).toContain('3π/2');
    expect(texts).toContain('x');
    expect(texts).toContain('y');
    expect(texts).toHaveLength(19);
    expect(labelBoxesOverlap(labeled.labels)).toBe(false);
    for (const label of labeled.labels) {
      const box = labelBox(label);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(480);
      expect(box.bottom).toBeLessThanOrEqual(480);
    }
  });

  it('по умолчанию выключает подписи только у тригонометрического круга', () => {
    expect(getMathFigureDefaultProps('trig-circle').showLabels).toBe(false);
    expect(getMathFigureDefaultProps('regular-cube').showLabels).toBe(true);
    expect(getMathFigureDefaultProps('cube').showHiddenEdges).toBe(true);
    expect(getMathFigureDefaultProps('regular-cube').showHiddenEdges).toBe(true);
  });

  it('рисует ионную связь NaCl с переносом электрона', () => {
    const geometry = buildMathFigureGeometry({
      w: 340,
      h: 180,
      kind: 'ionic-bond',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.ellipses).toHaveLength(2);
    expect(geometry.extraDots).toHaveLength(8);
    expect(geometry.labels.map((label) => label.text)).toEqual(['Na', 'Cl', 'e⁻']);

    const [naElectron, clElectron] = geometry.extraDots;
    const [{ from, to }] = geometry.visibleEdges;
    expect(from.x).toBeGreaterThan(naElectron.x);
    expect(to.x).toBeGreaterThan(from.x);
    expect(to.x).toBeLessThan(clElectron.x);
    expect(from.y).toBeCloseTo(naElectron.y);
    expect(to.y).toBeCloseTo(clElectron.y);
    expect(geometry.labels[2].x).toBe(Math.round((from.x + to.x) / 2));
  });

  it('рисует общую пару H₂ в перекрытии и сохраняет цвета атомов', () => {
    const geometry = buildMathFigureGeometry({
      w: 260,
      h: 130,
      kind: 'covalent-bond',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.visibleEdges).toHaveLength(0);
    expect(geometry.extraDots).toHaveLength(2);
    expect(geometry.ellipses).toHaveLength(0);
    expect(geometry.visibleArcs).toHaveLength(2);
    expect(geometry.labels.map((label) => label.text)).toEqual(['H', 'H']);
    expect(geometry.extraDots.map(({ accent }) => accent)).toEqual(['blue', 'orange']);
    expect(geometry.labels.map(({ accent }) => accent)).toEqual(['blue', 'orange']);
    expect(geometry.visibleArcs.map(({ accent }) => accent)).toEqual(['blue', 'orange']);
    for (const dot of geometry.extraDots) {
      for (const { cx, cy, rx, ry } of geometry.visibleArcs) {
        expect(((dot.x - cx) / rx) ** 2 + ((dot.y - cy) / ry) ** 2).toBeLessThan(1);
      }
    }
  });

  it('рисует водородную связь линейно O–H···O', () => {
    const geometry = buildMathFigureGeometry({
      w: 380,
      h: 210,
      kind: 'hydrogen-bond',
      showHiddenEdges: true,
      showLabels: true,
      showHeight: false,
    });

    expect(geometry.hiddenEdges).toHaveLength(0);
    const ticks = geometry.hydrogenBondTicks ?? [];
    expect(ticks).toHaveLength(7);
    expect(geometry.labels.filter((label) => label.text === 'O')).toHaveLength(2);
    const step = ticks[1].from.x - ticks[0].from.x;
    ticks.forEach(({ from, to }, index) => {
      expect(from.x).toBe(to.x);
      expect(to.y - from.y).toBe(6);
      expect(from.x - ticks[0].from.x).toBeCloseTo(index * step);
    });
  });

  it('рисует воду, CO₂, метан и бензол', () => {
    const water = buildMathFigureGeometry({
      w: 240,
      h: 200,
      kind: 'water',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });
    expect(water.visibleEdges).toHaveLength(2);
    expect(water.visibleArcs).toHaveLength(1);
    expect(water.labels.map((label) => label.text)).toEqual(['O', 'H', 'H']);

    const co2 = buildMathFigureGeometry({
      w: 320,
      h: 140,
      kind: 'carbon-dioxide',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });
    expect(co2.visibleEdges).toHaveLength(4);
    expect(co2.labels.map((label) => label.text)).toEqual(['O', 'C', 'O']);

    const methane = buildMathFigureGeometry({
      w: 240,
      h: 240,
      kind: 'methane',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });
    expect(methane.visibleEdges).toHaveLength(0);
    expect(methane.ellipses).toHaveLength(4);
    expect(methane.orbitalLobes?.filter((lobe) => lobe.minor)).toHaveLength(4);
    expect(methane.orbitalLobes?.filter((lobe) => !lobe.minor)).toHaveLength(4);
    const hydrogens = methane.labels.filter((label) => label.text === 'H');
    expect(hydrogens).toHaveLength(4);
    for (const [index, hydrogen] of hydrogens.entries()) {
      const orbital = methane.ellipses[index];
      expect(hydrogen.x).toBe(orbital.cx);
      expect(hydrogen.y - (hydrogen.fontSize ?? 0) * 0.36).toBeCloseTo(orbital.cy);
    }

    const benzene = buildMathFigureGeometry({
      w: 240,
      h: 240,
      kind: 'benzene',
      showHiddenEdges: false,
      showLabels: true,
      showHeight: false,
    });
    expect(benzene.visibleEdges).toHaveLength(6);
    expect(benzene.ellipses).toHaveLength(1);
  });

  it('поддерживает все kind без пустой геометрии', () => {
    for (const kind of MATH_FIGURE_KINDS) {
      const geometry = buildMathFigureGeometry({
        w: 200,
        h: 200,
        kind,
        showHiddenEdges: true,
        showLabels: true,
        showHeight: true,
      });
      const drawn =
        geometry.visibleEdges.length +
        geometry.ellipses.length +
        geometry.visibleArcs.length +
        (geometry.orbitalLobes?.length ?? 0) +
        geometry.labels.length;
      expect(drawn).toBeGreaterThan(0);
    }
  });
});

function distanceToPolyline(point: MathFigurePoint, polyline: MathFigurePoint[]) {
  let best = Number.POSITIVE_INFINITY;
  for (let index = 0; index < polyline.length - 1; index += 1) {
    const from = polyline[index];
    const to = polyline[index + 1];
    if (!from || !to) continue;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length2 = dx * dx + dy * dy || 1;
    const t = Math.min(
      1,
      Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length2),
    );
    best = Math.min(best, Math.hypot(from.x + dx * t - point.x, from.y + dy * t - point.y));
  }
  return best;
}

function labelBox(label: MathFigureLabel) {
  const fontSize = MATH_FIGURE_VISUAL.labelFontSize;
  const width = Math.max(fontSize * 0.6, label.text.length * fontSize * 0.58);
  const height = fontSize;
  let left = label.x;
  if (label.anchor === 'middle') left -= width / 2;
  if (label.anchor === 'end') left -= width;
  const right = left + width;
  let top = label.y - height;
  if (label.baseline === 'middle') top = label.y - height * 0.65;
  if (label.baseline === 'hanging') top = label.y;
  return { left, right, top, bottom: top + height };
}

function labelBoxesOverlap(labels: MathFigureLabel[]) {
  const boxes = labels.map(labelBox);
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      if (!a || !b) continue;
      const separated =
        a.right < b.left + 1 ||
        b.right < a.left + 1 ||
        a.bottom < b.top + 1 ||
        b.bottom < a.top + 1;
      if (!separated) return true;
    }
  }
  return false;
}
