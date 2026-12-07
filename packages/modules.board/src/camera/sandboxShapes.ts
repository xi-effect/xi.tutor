/** Учебные фигуры песочницы. Они не ссылаются на документ основной доски. */
export function navigationSandboxShapes(): Array<{
  type: 'geo';
  x: number;
  y: number;
  props: { geo: 'rectangle' | 'ellipse'; w: number; h: number; fill: 'solid'; color: string };
}> {
  return [
    {
      type: 'geo',
      x: -180,
      y: -90,
      props: { geo: 'rectangle', w: 200, h: 130, fill: 'solid', color: 'blue' },
    },
    {
      type: 'geo',
      x: 70,
      y: -50,
      props: { geo: 'ellipse', w: 140, h: 140, fill: 'solid', color: 'orange' },
    },
    {
      type: 'geo',
      x: -40,
      y: 90,
      props: { geo: 'rectangle', w: 120, h: 70, fill: 'solid', color: 'violet' },
    },
  ];
}

export const NAVIGATION_SANDBOX_CAMERA = { x: 0, y: 0, z: 1 };
