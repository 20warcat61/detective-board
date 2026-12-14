// Рисует картинки для пинов в public/pins. Запуск: node scripts/make-pins.mjs
// (нужны Node 22.18+ и Playwright).
//
// Пин на карте состоит из двух слоёв: векторный силуэт, залитый любым цветом,
// и поверх него эта прозрачная картинка: тень, игла, прокол, объём, грязь.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ANGLE_LIMIT,
  ANGLE_STEP,
  IMAGE_SCALE,
  NEEDLE_TIP_Y,
  PIN_BOX,
  PIN_VARIANTS,
  bodySegments,
  curveTo,
  ellipse,
  lineTo,
  move,
  needle,
  overlayFile,
  rotate,
  toSvgPath,
  turned,
  waist,
} from "../src/ui/pinShape.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

const SHADOW = "#0b0805";
const GRIME = "#17110b"; // грязь
const DUST = "#cbbf9f"; // пыль и выгоревшие места
const LIGHT = { x: 0.978, y: 0.209 }; // куда падает тень, одинаково при любом наклоне
const HEIGHT = 0.9; // насколько высоко пин торчит над доской

const gray = (brightness) => {
  const v = Math.round(brightness * 255);
  return `rgb(${v},${v},${v})`;
};

// Случайные числа с «зерном»: при каждом запуске получаются одни и те же картинки
function seeded(seed) {
  let a = seed;
  return (min, max) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}

// Тень: части пина сдвигаются тем дальше, чем выше они над остриём.
// spread > 1 делает слой шире — так получается мягкий край
function shadowPath(angle, spread) {
  const cast = (x, y, height) => {
    const p = rotate(x, y, angle);
    const h = (NEEDLE_TIP_Y - height) * HEIGHT;
    return { x: p.x + LIGHT.x * h, y: p.y + LIGHT.y * h };
  };
  // Диски сдвигаются целиком, талия и игла — по точкам
  const disc = (cy, rx, ry) =>
    ellipse((x, y) => cast(x, y, cy), 0, cy, rx * spread, ry * spread);
  const slant = (x, y) => cast(x, y, y);
  return [
    ...disc(12, 22, 10),
    ...disc(9, 22, 10),
    ...waist(slant, spread),
    ...disc(-17, 18, 9),
    ...disc(-22, 18, 9),
    ...needle(slant, 2.5 * spread),
  ];
}

// Неровное пятнышко грязи
function blot(t, random, cx, cy, radius) {
  const segments = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const r = radius * random(0.45, 1.35);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r * 0.65;
    segments.push(i === 0 ? move(t, x, y) : lineTo(t, x, y));
  }
  segments.push(["Z"]);
  return segments;
}

// Пятна на шляпке (сбиты к одному краю) и пара потёртостей на юбочке
function dirtSpots(t, random) {
  const side = random(0, Math.PI * 2);
  const segments = [];
  for (let i = 0; i < 6; i++) {
    const angle = side + random(-1.4, 1.4);
    const far = random(0.3, 0.82);
    segments.push(
      ...blot(t, random, Math.cos(angle) * 18 * far, -22 + Math.sin(angle) * 9 * far, random(0.7, 2.2)),
    );
  }
  segments.push(...blot(t, random, random(-17, -6), random(11, 15), random(1.5, 3)));
  segments.push(...blot(t, random, random(6, 17), random(11, 15), random(0.8, 2)));
  return segments;
}

// Тонкие ломаные царапины на шляпке
function scratches(t, random) {
  const segments = [];
  for (let i = 0; i < 3; i++) {
    const x = random(-11, 4);
    const y = random(-26, -19);
    const dx = random(4, 10);
    const dy = random(-3, 3);
    segments.push(
      move(t, x, y),
      lineTo(t, x + dx * 0.5, y + dy * 0.5 + random(-0.8, 0.8)),
      lineTo(t, x + dx, y + dy),
    );
  }
  return segments;
}

// Все слои одной картинки в виде SVG-контуров
function describe(angle, variant) {
  const t = turned(angle);
  const random = seeded(1000 + variant * 77);
  const tip = rotate(0, NEEDLE_TIP_Y, angle);
  // Прокол лежит на доске и не наклоняется вместе с пином
  const flat = (x, y) => ({ x: tip.x + x, y: tip.y + y });
  const d = toSvgPath;

  // Нижний слой: тень, вмятина, игла, прокол. Из него вырезается корпус
  const under = [
    { d: d(shadowPath(angle, 1.2)), fill: SHADOW, alpha: 0.13, blur: 1.3 },
    { d: d(shadowPath(angle, 1.06)), fill: SHADOW, alpha: 0.2, blur: 1.3 },
    { d: d(shadowPath(angle, 0.9)), fill: SHADOW, alpha: 0.3, blur: 1.3 },
    { d: d(ellipse(flat, 0, 0, 7.5, 4.5)), fill: GRIME, alpha: 0.3 },
    { d: d(needle(t, 2.8)), fill: "#4b4a45", stroke: "#1f1d1a", width: 1.2, alpha: 1 },
    { d: d(ellipse(flat, 0, 0, 3.8, 2.4)), fill: "#0d0a07", alpha: 0.95 },
  ];

  // Объём: чем темнее серый, тем сильнее затемнится выбранный цвет.
  // Каждый следующий слой полностью перекрывает предыдущий
  const shading = [
    { d: d(ellipse(t, 0, 9, 22, 10)), fill: gray(0.9), stroke: gray(0.4), width: 1.5 },
    { d: d(waist(t)), fill: gray(0.74), stroke: gray(0.4), width: 1.2 },
    { d: d(ellipse(t, 0, -17, 18, 9)), fill: gray(0.62), stroke: gray(0.4), width: 1.5 },
    { d: d(ellipse(t, 0, -22, 18, 9)), fill: gray(1), stroke: gray(0.4), width: 1.5 },
  ];

  // Поверх цвета: выгоревшее пятно, грязь, царапины, матовые отсветы
  const over = [
    { d: d(ellipse(t, -3, -23, 12, 5.5)), fill: DUST, alpha: 0.16 },
    { d: d(dirtSpots(t, random)), fill: GRIME, alpha: 0.5 },
    { d: d(scratches(t, random)), stroke: GRIME, width: 0.8, alpha: 0.75 },
    {
      d: d([
        ...ellipse(t, -9, -25, 4, 1.6),
        move(t, -8, -12),
        curveTo(t, -4, -6, -4, -1, -9, 6),
        curveTo(t, -6, -1, -6, -6, -8, -12),
        ["Z"],
        ...ellipse(t, -13, 11, 4, 1.6),
      ]),
      fill: DUST,
      alpha: 0.28,
    },
    // потёртые кромки: по ним читается форма даже у почти чёрного пина
    {
      d: d([
        move(t, -16.6, -22),
        curveTo(t, -16.6, -26.5, -9, -30, 0, -30),
        curveTo(t, 4, -30, 7, -29.4, 9, -28.6),
        move(t, -20.6, 10),
        curveTo(t, -20, 14, -13, 17.6, -3, 17.9),
      ]),
      stroke: DUST,
      width: 0.9,
      alpha: 0.34,
    },
  ];

  return { body: d(bodySegments(t)), under, shading, over };
}

// Эта функция выполняется внутри браузера
function paint({ scene, box, k, ghost }) {
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = box.width * k;
    c.height = box.height * k;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
    g.lineJoin = "round";
    g.lineCap = "round";
    return [c, g];
  };
  const layer = (g, item) => {
    const path = new Path2D(item.d);
    g.globalAlpha = item.alpha ?? 1;
    g.filter = item.blur ? `blur(${item.blur * k}px)` : "none";
    if (item.fill) {
      g.fillStyle = item.fill;
      g.fill(path);
    }
    if (item.stroke) {
      g.strokeStyle = item.stroke;
      g.lineWidth = item.width;
      g.stroke(path);
    }
  };
  const body = new Path2D(scene.body);

  const [under, u] = canvas();
  for (const item of scene.under) layer(u, item);
  u.globalAlpha = 1;
  u.filter = "none";
  u.globalCompositeOperation = "destination-out";
  u.fill(body);

  const [shade, s] = canvas();
  s.strokeStyle = "rgb(36,36,36)"; // наружная обводка силуэта
  s.lineWidth = 3;
  s.stroke(body);
  s.fillStyle = "rgb(140,140,140)";
  s.fill(body);
  s.save();
  s.clip(body);
  s.strokeStyle = "rgb(102,102,102)";
  s.stroke(body);
  s.restore();
  for (const item of scene.shading) layer(s, item);
  // Переводим серый в «чёрный с прозрачностью»
  const pixels = s.getImageData(0, 0, shade.width, shade.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const darkness = 1 - pixels.data[i] / 255;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 0;
    pixels.data[i + 3] = Math.round(pixels.data[i + 3] * darkness);
  }
  s.putImageData(pixels, 0, 0);

  const [result, r] = canvas();
  r.setTransform(1, 0, 0, 1, 0, 0);
  r.globalAlpha = ghost ? 0.5 : 1;
  r.drawImage(under, 0, 0);
  r.drawImage(shade, 0, 0);
  const [top, o] = canvas();
  for (const item of scene.over) layer(o, item);
  r.drawImage(top, 0, 0);

  // Проверка: ничего не должно упираться в край картинки
  const data = r.getImageData(0, 0, result.width, result.height).data;
  let clipped = false;
  for (let y = 0; y < result.height; y++) {
    for (let x = 0; x < result.width; x++) {
      const edge = x === 0 || y === 0 || x === result.width - 1 || y === result.height - 1;
      if (edge && data[(y * result.width + x) * 4 + 3] > 4) clipped = true;
    }
  }
  return { url: result.toDataURL("image/png"), clipped };
}

mkdirSync(join(publicDir, "pins"), { recursive: true });
for (const name of readdirSync(join(publicDir, "pins"))) {
  if (name.endsWith(".png")) rmSync(join(publicDir, "pins", name));
}

const browser = await chromium.launch();
const page = await browser.newPage();
let count = 0;
let clipped = 0;

async function save(angle, variant, ghost) {
  const scene = describe(angle, variant);
  const result = await page.evaluate(paint, { scene, box: PIN_BOX, k: IMAGE_SCALE, ghost });
  const png = Buffer.from(result.url.split(",")[1], "base64");
  writeFileSync(join(publicDir, overlayFile(angle, variant, ghost)), png);
  count++;
  if (result.clipped) clipped++;
}

for (let angle = -ANGLE_LIMIT; angle <= ANGLE_LIMIT; angle += ANGLE_STEP) {
  for (let variant = 0; variant < PIN_VARIANTS; variant++) await save(angle, variant, false);
  await save(angle, 0, true);
}

await browser.close();
console.log(`Готово: ${count} картинок в public/pins`);
if (clipped > 0) {
  console.error(`Обрезано картинок: ${clipped}. Увеличьте PIN_BOX в src/ui/pinShape.ts`);
  process.exit(1);
}
