import type {
  MathFigureEdge,
  MathFigureGeometry,
  MathFigureLabel,
  MathFigurePoint,
} from './buildMathFigureGeometry';

/** Место снаружи окружности под подписи углов и стрелки осей. */
const LABEL_PAD = 96;
/** Насколько ось длиннее радиуса. */
const AXIS_EXTRA = 56;

const TRIG_MARKS: { turns: number; text: string }[] = [
  { turns: 0, text: '0' },
  { turns: 1 / 12, text: 'π/6' },
  { turns: 1 / 8, text: 'π/4' },
  { turns: 1 / 6, text: 'π/3' },
  { turns: 1 / 4, text: 'π/2' },
  { turns: 1 / 3, text: '2π/3' },
  { turns: 3 / 8, text: '3π/4' },
  { turns: 5 / 12, text: '5π/6' },
  { turns: 1 / 2, text: 'π' },
  { turns: 7 / 12, text: '7π/6' },
  { turns: 5 / 8, text: '5π/4' },
  { turns: 2 / 3, text: '4π/3' },
  { turns: 3 / 4, text: '3π/2' },
  { turns: 5 / 6, text: '5π/3' },
  { turns: 7 / 8, text: '7π/4' },
  { turns: 11 / 12, text: '11π/6' },
];

function pt(x: number, y: number): MathFigurePoint {
  return { x, y };
}

function snap(n: number): number {
  return Math.round(n);
}

function edge(from: MathFigurePoint, to: MathFigurePoint): MathFigureEdge {
  return { from, to };
}

function emptyGeometry(): MathFigureGeometry {
  return {
    visibleEdges: [],
    hiddenEdges: [],
    heightEdges: [],
    medianEdges: [],
    bisectorEdges: [],
    ellipses: [],
    visibleArcs: [],
    hiddenArcs: [],
    visibleCurves: [],
    hiddenCurves: [],
    marks: [],
    extraDots: [],
    labels: [],
  };
}

type AngleFamily = 'axis' | 'diagonal' | 'oblique';

function familyOf(turns: number): AngleFamily {
  const normalized = ((turns % 1) + 1) % 1;
  const eighths = normalized * 8;
  const nearest = Math.round(eighths);
  if (Math.abs(eighths - nearest) > 1e-4) return 'oblique';
  return nearest % 2 === 0 ? 'axis' : 'diagonal';
}

function angleLabel(
  cx: number,
  cy: number,
  radius: number,
  turns: number,
  text: string,
): MathFigureLabel {
  const theta = turns * Math.PI * 2;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const family = familyOf(turns);
  const gap = family === 'axis' ? 8 : family === 'diagonal' ? 40 : 22;
  let x = cx + (radius + gap) * cos;
  let y = cy - (radius + gap) * sin;

  if (family === 'axis' && Math.abs(sin) < 0.2) y -= 16;
  if (family === 'axis' && Math.abs(cos) < 0.2) x += 18;

  let anchor: MathFigureLabel['anchor'] = 'middle';
  if (cos > 0.25) anchor = 'start';
  else if (cos < -0.25) anchor = 'end';

  let baseline: MathFigureLabel['baseline'] = 'middle';
  if (sin > 0.25) baseline = 'auto';
  else if (sin < -0.25) baseline = 'hanging';

  return {
    x: snap(x),
    y: snap(y),
    text,
    anchor,
    baseline,
  };
}

function arrowHead(tip: MathFigurePoint, direction: 'right' | 'up'): MathFigureEdge[] {
  const length = 11;
  const wing = 6;
  if (direction === 'right') {
    return [
      edge(pt(tip.x - length, tip.y - wing), tip),
      edge(pt(tip.x - length, tip.y + wing), tip),
    ];
  }
  return [edge(pt(tip.x - wing, tip.y + length), tip), edge(pt(tip.x + wing, tip.y + length), tip)];
}

export function buildTrigCircle(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const cx = w / 2;
  const cy = h / 2;
  const half = Math.min(w, h) / 2;
  const radius = Math.max(24, half - LABEL_PAD);
  const axisExtra = Math.min(AXIS_EXTRA, Math.max(14, half - radius - 16));
  const reach = radius + axisExtra;
  const right = pt(cx + reach, cy);
  const top = pt(cx, cy - reach);

  const ticks: MathFigureEdge[] = [];
  const labels: MathFigureLabel[] = [];
  const tick = Math.min(12, radius * 0.16);

  for (const mark of TRIG_MARKS) {
    const theta = mark.turns * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    if (familyOf(mark.turns) !== 'axis') {
      ticks.push(
        edge(
          pt(cx + (radius - tick) * cos, cy - (radius - tick) * sin),
          pt(cx + radius * cos, cy - radius * sin),
        ),
      );
    }
    if (showLabels) labels.push(angleLabel(cx, cy, radius, mark.turns, mark.text));
  }

  if (showLabels) {
    labels.push(
      {
        x: snap(right.x - 2),
        y: snap(right.y + 8),
        text: 'x',
        anchor: 'middle',
        baseline: 'hanging',
      },
      {
        x: snap(top.x + 10),
        y: snap(top.y),
        text: 'y',
        anchor: 'start',
        baseline: 'middle',
      },
      {
        x: snap(cx + 12),
        y: snap(cy + 14),
        text: 'O',
        anchor: 'start',
        baseline: 'hanging',
      },
    );
  }

  return {
    ...emptyGeometry(),
    ellipses: [{ cx, cy, rx: radius, ry: radius }],
    visibleEdges: [
      edge(pt(cx - reach, cy), right),
      edge(pt(cx, cy + reach), top),
      ...arrowHead(right, 'right'),
      ...arrowHead(top, 'up'),
      ...ticks,
    ],
    extraDots: [pt(cx, cy)],
    labels,
  };
}
