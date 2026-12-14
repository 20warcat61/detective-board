// Геометрия пина (силовой кнопки). Ею пользуются три места: пин на карте
// (src/scene/pin.ts), образец в окне и рисовальщик картинок scripts/make-pins.mjs.
// Поэтому здесь не должно быть импортов.
//
// Единицы — пиксели карты при сетке 150 DPI. Точка (0, 0) — остриё иглы:
// туда попадает клик и туда крепится нить. Фигура описана «стоя прямо»,
// наклон PIN_ANGLE задаётся уже готовому пину на карте.

export const PIN_ANGLE = 15; // наклон всех пинов в градусах, по часовой
export const IMAGE_SCALE = 2; // картинки нарисованы с двойным запасом чёткости

// Рамка картинки вокруг острия (0, 0): в неё помещаются пин и тень
export const PIN_BOX = { x: -28, y: -80, width: 116, height: 90 };

export const NEEDLE_TIP_Y = 42; // расстояние от середины «талии» до острия

export type Segment =
  | ["M", number, number]
  | ["L", number, number]
  | ["C", number, number, number, number, number, number]
  | ["Z"];

export type Point = { x: number; y: number };
export type Transform = (x: number, y: number) => Point;

const round = (n: number) => Math.round(n * 10) / 10;

export function rotate(x: number, y: number, degrees: number): Point {
  const r = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r) };
}

// Переносит начало координат в остриё иглы и подгоняет под масштаб сцены
export const placed =
  (scale = 1): Transform =>
  (x, y) => ({ x: round(x * scale), y: round((y - NEEDLE_TIP_Y) * scale) });

export function move(t: Transform, x: number, y: number): Segment {
  const p = t(x, y);
  return ["M", p.x, p.y];
}

export function lineTo(t: Transform, x: number, y: number): Segment {
  const p = t(x, y);
  return ["L", p.x, p.y];
}

export function curveTo(
  t: Transform,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
  y: number,
): Segment {
  const a = t(x1, y1);
  const b = t(x2, y2);
  const c = t(x, y);
  return ["C", a.x, a.y, b.x, b.y, c.x, c.y];
}

export function ellipse(t: Transform, cx: number, cy: number, rx: number, ry: number): Segment[] {
  const kx = rx * 0.5523;
  const ky = ry * 0.5523;
  return [
    move(t, cx + rx, cy),
    curveTo(t, cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry),
    curveTo(t, cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
    curveTo(t, cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry),
    curveTo(t, cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy),
    ["Z"],
  ];
}

// Зауженная «талия» между юбочкой и шляпкой
export function waist(t: Transform, spread = 1): Segment[] {
  const k = spread;
  return [
    move(t, -12 * k, -17),
    lineTo(t, 12 * k, -17),
    curveTo(t, 6 * k, -9, 6 * k, 0, 14 * k, 9),
    lineTo(t, -14 * k, 9),
    curveTo(t, -6 * k, 0, -6 * k, -9, -12 * k, -17),
    ["Z"],
  ];
}

export const needle = (t: Transform, halfWidth: number): Segment[] => [
  move(t, -halfWidth, 16),
  lineTo(t, halfWidth, 16),
  lineTo(t, 0, NEEDLE_TIP_Y),
  ["Z"],
];

// Силуэт всего корпуса — именно его заливает выбранный цвет
export const bodySegments = (t: Transform): Segment[] => [
  ...ellipse(t, 0, 12, 22, 10),
  ...ellipse(t, 0, 9, 22, 10),
  ...waist(t),
  ...ellipse(t, 0, -17, 18, 9),
  ...ellipse(t, 0, -22, 18, 9),
];

// Путь к картинке внутри папки public
export const overlayFile = (ghost = false): string => (ghost ? "pins/ghost.png" : "pins/pin.png");

export const toSvgPath = (segments: Segment[]): string => segments.map((s) => s.join(" ")).join(" ");
