import type {
  MathFigureArc,
  MathFigureEdge,
  MathFigureGeometry,
  MathFigureLabel,
  MathFigurePoint,
} from './buildMathFigureGeometry';
import { MATH_FIGURE_VISUAL } from './visualStyles';
import type { MathFigureKind } from './kinds';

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

function atomLabel(p: MathFigurePoint, text: string): MathFigureLabel {
  return {
    x: snap(p.x),
    y: snap(p.y),
    text,
    anchor: 'middle',
    baseline: 'middle',
  };
}

function caption(
  p: MathFigurePoint,
  text: string,
  slot: 'above' | 'below' | 'left' | 'right',
): MathFigureLabel {
  const gap = 18;
  switch (slot) {
    case 'above':
      return { x: snap(p.x), y: snap(p.y - gap), text, anchor: 'middle', baseline: 'auto' };
    case 'below':
      return {
        x: snap(p.x),
        y: snap(p.y + gap * 0.35),
        text,
        anchor: 'middle',
        baseline: 'hanging',
      };
    case 'left':
      return { x: snap(p.x - gap), y: snap(p.y), text, anchor: 'end', baseline: 'middle' };
    case 'right':
      return { x: snap(p.x + gap), y: snap(p.y), text, anchor: 'start', baseline: 'middle' };
  }
}

function hypot(a: MathFigurePoint, b: MathFigurePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y) || 1;
}

function shorten(
  a: MathFigurePoint,
  b: MathFigurePoint,
  inset: number = MATH_FIGURE_VISUAL.atomInset,
): MathFigureEdge {
  const len = hypot(a, b);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  return edge(pt(a.x + ux * inset, a.y + uy * inset), pt(b.x - ux * inset, b.y - uy * inset));
}

function parallelBonds(a: MathFigurePoint, b: MathFigurePoint, gap = 3.5): MathFigureEdge[] {
  const len = hypot(a, b);
  const nx = (-(b.y - a.y) / len) * gap;
  const ny = ((b.x - a.x) / len) * gap;
  const a1 = pt(a.x + nx, a.y + ny);
  const b1 = pt(b.x + nx, b.y + ny);
  const a2 = pt(a.x - nx, a.y - ny);
  const b2 = pt(b.x - nx, b.y - ny);
  return [shorten(a1, b1), shorten(a2, b2)];
}

function arrow(from: MathFigurePoint, to: MathFigurePoint, head = 12): MathFigureEdge[] {
  const len = hypot(from, to);
  const ux = (to.x - from.x) / len;
  const uy = (to.y - from.y) / len;
  const px = -uy;
  const py = ux;
  const base = pt(to.x - ux * head, to.y - uy * head);
  return [
    edge(from, to),
    edge(pt(base.x + px * head * 0.45, base.y + py * head * 0.45), to),
    edge(pt(base.x - px * head * 0.45, base.y - py * head * 0.45), to),
  ];
}

function atAngle(origin: MathFigurePoint, length: number, deg: number): MathFigurePoint {
  const rad = (deg * Math.PI) / 180;
  return pt(origin.x + length * Math.cos(rad), origin.y + length * Math.sin(rad));
}

/** Пара электронов на оболочке (угол — направление от ядра). */
function electronPair(
  center: MathFigurePoint,
  radius: number,
  deg: number,
  spread = 4.5,
): MathFigurePoint[] {
  const rad = (deg * Math.PI) / 180;
  const mx = center.x + radius * Math.cos(rad);
  const my = center.y + radius * Math.sin(rad);
  const px = -Math.sin(rad) * spread;
  const py = Math.cos(rad) * spread;
  return [pt(mx + px, my + py), pt(mx - px, my - py)];
}

function electronDot(center: MathFigurePoint, radius: number, deg: number): MathFigurePoint {
  return atAngle(center, radius, deg);
}

function buildIonicBond(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const cy = h / 2 - 8;
  const na = pt(w * 0.28, cy);
  const cl = pt(w * 0.72, cy);
  const naShell = Math.min(34, w * 0.11, h * 0.26);
  const clShell = Math.min(40, w * 0.13, h * 0.26);
  const naElectron = electronDot(na, naShell, 0);
  const clElectron = electronDot(cl, clShell, 180);
  const arrowGap = Math.min(8, (clElectron.x - naElectron.x) / 3);
  const transferFrom = pt(naElectron.x + arrowGap, cy);
  const transferTo = pt(clElectron.x - arrowGap, cy);
  const transferHead = Math.min(12, (transferTo.x - transferFrom.x) / 2);
  const transferCenter = pt((transferFrom.x + transferTo.x) / 2, cy);

  return {
    ...emptyGeometry(),
    ellipses: [
      { cx: na.x, cy: na.y, rx: naShell, ry: naShell },
      { cx: cl.x, cy: cl.y, rx: clShell, ry: clShell },
    ],
    visibleEdges: arrow(transferFrom, transferTo, transferHead),
    extraDots: [
      naElectron,
      clElectron,
      ...electronPair(cl, clShell, 90),
      ...electronPair(cl, clShell, -90),
      ...electronPair(cl, clShell, 0),
    ],
    labels: showLabels
      ? [atomLabel(na, 'Na'), atomLabel(cl, 'Cl'), caption(transferCenter, 'e⁻', 'above')]
      : [],
  };
}

function buildCovalentBond(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const cy = h / 2;
  const center = w / 2;
  const distance = Math.min(w * 0.27, h * 0.62);
  const left = pt(center - distance / 2, cy);
  const right = pt(center + distance / 2, cy);
  const electronOffset = Math.min(6, distance * 0.23);
  const halfHeight = distance * 0.74;
  const endOffset = distance * 0.14;
  const rx = distance * 0.5;
  const centerOffset = distance * 0.13;
  const ry = halfHeight / Math.sqrt(1 - (centerOffset / rx) ** 2);

  const overlapArc = (side: -1 | 1): MathFigureArc => {
    const x = center + side * endOffset;

    return {
      cx: x + side * centerOffset,
      cy,
      rx,
      ry,
      start: pt(x, cy - halfHeight),
      end: pt(x, cy + halfHeight),
      sweep: side === 1 ? 0 : 1,
      accent: side === 1 ? 'orange' : 'blue',
    };
  };

  return {
    ...emptyGeometry(),
    visibleArcs: [overlapArc(-1), overlapArc(1)],
    extraDots: [
      { x: center, y: cy - electronOffset, accent: 'blue' },
      { x: center, y: cy + electronOffset, accent: 'orange' },
    ],
    labels: showLabels
      ? [
          { ...atomLabel(left, 'H'), accent: 'blue' },
          { ...atomLabel(right, 'H'), accent: 'orange' },
        ]
      : [],
  };
}

function buildPolarBond(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const cy = h / 2 + 8;
  const left = pt(w * 0.28, cy);
  const right = pt(w * 0.72, cy);
  const dipoleFrom = pt(left.x + 18, cy + 36);
  const dipoleTo = pt(right.x - 18, cy + 36);
  const bar = 8;

  return {
    ...emptyGeometry(),
    visibleEdges: [
      shorten(left, right),
      ...arrow(dipoleFrom, dipoleTo),
      edge(pt(dipoleFrom.x, dipoleFrom.y - bar), pt(dipoleFrom.x, dipoleFrom.y + bar)),
    ],
    labels: showLabels
      ? [
          atomLabel(left, 'H'),
          atomLabel(right, 'Cl'),
          caption(left, 'δ+', 'above'),
          caption(right, 'δ−', 'above'),
        ]
      : [],
  };
}

function buildHydrogenBond(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const scale = Math.min(w, h) * 0.24;
  const leftO = pt(w * 0.28, h * 0.48);
  const leftHBond = atAngle(leftO, scale, 0);
  const leftHOther = atAngle(leftO, scale, -104.5);
  const rightO = atAngle(leftHBond, scale, 0);
  const rightH1 = atAngle(rightO, scale, -52.25);
  const rightH2 = atAngle(rightO, scale, 52.25);

  const inset = Math.min(MATH_FIGURE_VISUAL.atomInset, scale * 0.34);
  const gap = Math.min(14, scale * 0.27);
  const span = rightO.x - leftHBond.x - gap * 2;
  const tickCount = Math.max(3, Math.min(7, Math.round(span / 3)));
  const halfTick = Math.min(3, scale * 0.12);

  const hydrogenBondTicks = Array.from({ length: tickCount }, (_, index) => {
    const x = leftHBond.x + gap + (span * index) / (tickCount - 1);
    return edge(pt(x, leftHBond.y - halfTick), pt(x, leftHBond.y + halfTick));
  });

  return {
    ...emptyGeometry(),
    visibleEdges: [
      shorten(leftO, leftHOther, inset),
      shorten(leftO, leftHBond, inset),
      shorten(rightO, rightH1, inset),
      shorten(rightO, rightH2, inset),
    ],
    hydrogenBondTicks,
    labels: showLabels
      ? [
          atomLabel(leftO, 'O'),
          atomLabel(leftHOther, 'H'),
          atomLabel(leftHBond, 'H'),
          atomLabel(rightO, 'O'),
          atomLabel(rightH1, 'H'),
          atomLabel(rightH2, 'H'),
        ]
      : [],
  };
}

function waterMolecule(
  origin: MathFigurePoint,
  scale: number,
): {
  O: MathFigurePoint;
  H1: MathFigurePoint;
  H2: MathFigurePoint;
} {
  const half = 104.5 / 2;
  return {
    O: origin,
    H1: atAngle(origin, scale, 90 - half),
    H2: atAngle(origin, scale, 90 + half),
  };
}

function buildWater(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const scale = Math.min(w, h) * 0.32;
  const { O, H1, H2 } = waterMolecule(pt(w / 2, h * 0.38), scale);
  const inset = Math.min(MATH_FIGURE_VISUAL.atomInset, scale * 0.34);
  const angleRadius = scale * 0.48;
  const alongBond = (hydrogen: MathFigurePoint) =>
    pt(
      O.x + ((hydrogen.x - O.x) * angleRadius) / scale,
      O.y + ((hydrogen.y - O.y) * angleRadius) / scale,
    );

  return {
    ...emptyGeometry(),
    visibleEdges: [shorten(O, H1, inset), shorten(O, H2, inset)],
    visibleArcs: [
      {
        cx: O.x,
        cy: O.y,
        rx: angleRadius,
        ry: angleRadius,
        start: alongBond(H1),
        end: alongBond(H2),
        sweep: 1,
      },
    ],
    labels: showLabels ? [atomLabel(O, 'O'), atomLabel(H1, 'H'), atomLabel(H2, 'H')] : [],
  };
}

function buildCarbonDioxide(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const cy = h / 2;
  const C = pt(w / 2, cy);
  const left = pt(w * 0.22, cy);
  const right = pt(w * 0.78, cy);

  return {
    ...emptyGeometry(),
    visibleEdges: [...parallelBonds(left, C), ...parallelBonds(C, right)],
    labels: showLabels ? [atomLabel(left, 'O'), atomLabel(C, 'C'), atomLabel(right, 'O')] : [],
  };
}

function buildMethane(w: number, h: number, showLabels: boolean): MathFigureGeometry {
  const carbon = pt(w / 2, h / 2);
  const bondLength = Math.min(w, h) * 0.39;
  const hydrogenRadius = bondLength * 0.15;
  const lobeWidth = bondLength * 0.125;
  const fontSize = Math.min(MATH_FIGURE_VISUAL.labelFontSize, hydrogenRadius * 1.45);

  const sideX = Math.sqrt(2 / 3);
  const backZ = -Math.SQRT2 / 3;
  const directions = [
    { x: -sideX, y: 1 / 3, z: backZ },
    { x: sideX, y: 1 / 3, z: backZ },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 1 / 3, z: -2 * backZ },
  ];
  const yaw = Math.PI / 9;
  const tilt = (3 * Math.PI) / 20;
  const axes = directions.map(({ x, y, z }) => {
    const rotatedX = x * Math.cos(yaw) + z * Math.sin(yaw);
    const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
    return pt(rotatedX, y * Math.cos(tilt) + depth * Math.sin(tilt));
  });
  const hydrogens = axes.map(({ x, y }) =>
    pt(carbon.x + x * bondLength, carbon.y + y * bondLength),
  );

  return {
    ...emptyGeometry(),
    ellipses: hydrogens.map(({ x, y }) => ({
      cx: x,
      cy: y,
      rx: hydrogenRadius,
      ry: hydrogenRadius,
    })),
    orbitalLobes: [
      ...axes.map(({ x, y }) => ({
        from: pt(carbon.x - x * bondLength * 0.09, carbon.y - y * bondLength * 0.09),
        to: pt(carbon.x - x * bondLength * 0.29, carbon.y - y * bondLength * 0.29),
        halfWidth: lobeWidth * 0.44,
        minor: true,
      })),
      ...axes.map(({ x, y }) => {
        const tipDistance = bondLength - (hydrogenRadius * 0.78) / Math.hypot(x, y);

        return {
          from: pt(carbon.x + x * bondLength * 0.09, carbon.y + y * bondLength * 0.09),
          to: pt(carbon.x + x * tipDistance, carbon.y + y * tipDistance),
          halfWidth: lobeWidth,
        };
      }),
    ],
    labels: showLabels
      ? [
          { ...atomLabel(carbon, 'C'), fontSize },
          ...hydrogens.map(({ x, y }): MathFigureLabel => ({
            x,
            y: y + fontSize * 0.36,
            text: 'H',
            anchor: 'middle',
            baseline: 'auto',
            fontSize,
          })),
        ]
      : [],
  };
}

function buildBenzene(w: number, h: number): MathFigureGeometry {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - MATH_FIGURE_VISUAL.figurePad * 0.55;
  const vertices = Array.from({ length: 6 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    return pt(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
  });
  const sides = vertices.map((vertex, index) => edge(vertex, vertices[(index + 1) % 6]));

  return {
    ...emptyGeometry(),
    visibleEdges: sides,
    ellipses: [{ cx, cy, rx: r * 0.55, ry: r * 0.55 }],
  };
}

const CHEM_BUILDERS: Partial<
  Record<MathFigureKind, (w: number, h: number, showLabels: boolean) => MathFigureGeometry>
> = {
  'ionic-bond': buildIonicBond,
  'covalent-bond': buildCovalentBond,
  'polar-bond': buildPolarBond,
  'hydrogen-bond': buildHydrogenBond,
  water: buildWater,
  'carbon-dioxide': buildCarbonDioxide,
  methane: buildMethane,
  benzene: (w, h) => buildBenzene(w, h),
};

export function buildChemFigureGeometry(
  kind: MathFigureKind,
  w: number,
  h: number,
  showLabels: boolean,
): MathFigureGeometry | null {
  const builder = CHEM_BUILDERS[kind];
  return builder ? builder(w, h, showLabels) : null;
}
