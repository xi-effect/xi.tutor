import {
  arcPath,
  type MathFigureAccent,
  type MathFigureGeometry,
  type MathFigureOrbitalLobe,
} from './utils/buildMathFigureGeometry';
import { edgesToPolylines, polylinePath, uniqueEdgePoints } from './utils/edgesToPolylines';
import { MATH_FIGURE_LABEL_DY, MATH_FIGURE_VISUAL } from './utils/visualStyles';
import { SvgStaticText } from '../labels/SvgStaticText';

type MathFigureSvgContentProps = {
  geometry: MathFigureGeometry;
  strokeColor: string;
  strokeWidth: number;
  accentColors: Record<MathFigureAccent, string>;
};

function orbitalLobePath({ from, to, halfWidth }: MathFigureOrbitalLobe): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = (-dy / length) * halfWidth;
  const ny = (dx / length) * halfWidth;
  const controlX = from.x + dx * 0.62;
  const controlY = from.y + dy * 0.62;

  return [
    `M ${from.x} ${from.y}`,
    `C ${controlX + nx} ${controlY + ny} ${to.x + nx} ${to.y + ny} ${to.x} ${to.y}`,
    `C ${to.x - nx} ${to.y - ny} ${controlX - nx} ${controlY - ny} ${from.x} ${from.y}`,
    'Z',
  ].join(' ');
}

export function MathFigureSvgContent({
  geometry,
  strokeColor,
  strokeWidth,
  accentColors,
}: MathFigureSvgContentProps) {
  const { hiddenDash, heightDash, medianDash, bisectorDash, labelFontSize, electronRadius } =
    MATH_FIGURE_VISUAL;
  const jointRadius = strokeWidth / 2;
  const colorFor = (accent?: MathFigureAccent) => (accent ? accentColors[accent] : strokeColor);
  const vertices = uniqueEdgePoints([
    ...geometry.visibleEdges,
    ...geometry.hiddenEdges,
    ...geometry.heightEdges,
    ...geometry.medianEdges,
    ...geometry.bisectorEdges,
  ]);

  return (
    <g
      fill="none"
      stroke={strokeColor}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeMiterlimit={4}
    >
      {geometry.orbitalLobes?.map((lobe, index) => (
        <path
          key={`orbital-lobe-${index}`}
          d={orbitalLobePath(lobe)}
          fill={strokeColor}
          fillOpacity={lobe.minor ? 0.07 : 0.2}
          strokeWidth={strokeWidth * (lobe.minor ? 0.6 : 0.8)}
        />
      ))}

      {geometry.ellipses.map((ellipse, index) => (
        <ellipse
          key={`ellipse-${index}`}
          cx={ellipse.cx}
          cy={ellipse.cy}
          rx={ellipse.rx}
          ry={ellipse.ry}
          stroke={colorFor(ellipse.accent)}
        />
      ))}

      {geometry.visibleArcs.map((arc, index) => (
        <path key={`arc-visible-${index}`} d={arcPath(arc)} stroke={colorFor(arc.accent)} />
      ))}

      {geometry.visibleCurves.map((points, index) => (
        <path key={`curve-visible-${index}`} d={polylinePath(points)} />
      ))}

      {geometry.hiddenArcs.map((arc, index) => (
        <path key={`arc-hidden-${index}`} d={arcPath(arc)} strokeDasharray={hiddenDash} />
      ))}

      {geometry.hiddenCurves.map((points, index) => (
        <path key={`curve-hidden-${index}`} d={polylinePath(points)} strokeDasharray={hiddenDash} />
      ))}

      {edgesToPolylines(geometry.visibleEdges).map((points, index) => (
        <path key={`edge-visible-${index}`} d={polylinePath(points)} />
      ))}

      {edgesToPolylines(geometry.hiddenEdges).map((points, index) => (
        <path key={`edge-hidden-${index}`} d={polylinePath(points)} strokeDasharray={hiddenDash} />
      ))}

      {edgesToPolylines(geometry.heightEdges).map((points, index) => (
        <path key={`edge-height-${index}`} d={polylinePath(points)} strokeDasharray={heightDash} />
      ))}

      {edgesToPolylines(geometry.medianEdges).map((points, index) => (
        <path key={`edge-median-${index}`} d={polylinePath(points)} strokeDasharray={medianDash} />
      ))}

      {edgesToPolylines(geometry.bisectorEdges).map((points, index) => (
        <path
          key={`edge-bisector-${index}`}
          d={polylinePath(points)}
          strokeDasharray={bisectorDash}
        />
      ))}

      {geometry.marks.map((points, index) => (
        <path
          key={`mark-${index}`}
          d={polylinePath(points)}
          strokeLinecap="butt"
          strokeLinejoin="miter"
        />
      ))}

      {geometry.hydrogenBondTicks?.map(({ from, to }, index) => (
        <line
          key={`hydrogen-bond-tick-${index}`}
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          strokeWidth={strokeWidth * 0.65}
        />
      ))}

      {geometry.extraDots.map((point, index) => (
        <circle
          key={`dot-${index}`}
          cx={point.x}
          cy={point.y}
          r={electronRadius}
          fill={colorFor(point.accent)}
          stroke="none"
        />
      ))}

      {vertices.map((point, index) => (
        <circle
          key={`vertex-${index}`}
          cx={point.x}
          cy={point.y}
          r={jointRadius}
          fill={strokeColor}
          stroke="none"
        />
      ))}

      {geometry.labels.map((label, index) => (
        <SvgStaticText
          key={`label-${label.text}-${index}`}
          x={label.x}
          y={label.y}
          text={label.text}
          fontSize={label.fontSize ?? labelFontSize}
          fill={colorFor(label.accent)}
          anchor={label.anchor}
          dy={MATH_FIGURE_LABEL_DY[label.baseline]}
        />
      ))}
    </g>
  );
}
