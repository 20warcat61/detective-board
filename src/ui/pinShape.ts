// Геометрия пина (силовой кнопки). Ею пользуются три места: пин на карте
// (src/scene/pin.ts), образец в окне и рисовальщик картинок scripts/make-pins.mjs.
// Поэтому здесь не должно быть импортов.
//
// Единицы — пиксели карты при сетке 150 DPI. Точка (0, 0) — центр «талии»,
// за неё цепляется нить. Угол 0 — шляпкой вверх, плюс — по часовой.

export const ANGLE_LIMIT = 90; // пин наклоняется от -90 до +90 градусов
export const ANGLE_STEP = 10; // картинки нарисованы через каждые 10 градусов
export const PIN_VARIANTS = 3; // сколько вариантов потёртостей
export const IMAGE_SCALE = 2; // картинки нарисованы с двойным запасом чёткости

// Рамка картинки вокруг точки (0, 0): в неё помещаются пин и тень при любом угле
export const PIN_BOX = { x: -56, y: -50, width: 164, height: 108 };

export const NEEDLE_TIP_Y = 42; // остриё иглы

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

// Поворачивает точку пина и подгоняет под масштаб сцены
export const turned =
  (angle: number, scale = 1): Transform =>
  (x, y) => {
    const p = rotate(x, y, angle);
    return { x: round(p.x * scale), y: round(p.y * scale) };
  };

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

// Ближайший угол, для которого есть картинка
export const snapAngle = (angle: number): number => {
  const snapped = Math.round(angle / ANGLE_STEP) * ANGLE_STEP;
  return Math.max(-ANGLE_LIMIT, Math.min(ANGLE_LIMIT, snapped)) || 0;
};

// Путь к картинке внутри папки public. angle — уже «округлённый» snapAngle
export const overlayFile = (angle: number, variant: number, ghost = false): string =>
  ghost
    ? `pins/ghost-${angle + ANGLE_LIMIT}.png`
    : `pins/pin-${variant + 1}-${angle + ANGLE_LIMIT}.png`;

export const toSvgPath = (segments: Segment[]): string => segments.map((s) => s.join(" ")).join(" ");
