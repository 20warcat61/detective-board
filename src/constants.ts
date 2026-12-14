import type { Vector2 } from "@owlbear-rodeo/sdk";

export const ID = "com.example.detective-board";
export const TOOL_ID = `${ID}/tool`;
export const PIN_MODE = `${ID}/mode-pin`;
export const THREAD_MODE = `${ID}/mode-thread`;

export const GROUP_KEY = `${ID}/group`; // общий id всех деталей одного пина или нити
export const PIN_KEY = `${ID}/pin`; // метка главной детали пина (шляпки)
export const THREAD_KEY = `${ID}/thread`; // данные нити (на её главной детали)
export const PART_KEY = `${ID}/part`; // какая это деталь нити

// Готовые выцветшие цвета. Кроме них в окне можно выбрать любой другой
export const COLORS = [
  { name: "Кирпичный", value: "#8c242b" },
  { name: "Грязная охра", value: "#9e7e2e" },
  { name: "Болотный", value: "#3d5438" },
  { name: "Стальной синий", value: "#344d66" },
  { name: "Чернильный", value: "#43324f" },
  { name: "Старый пластик", value: "#b8b09c" },
  { name: "Сажа", value: "#2b2a28" },
];
export const DEFAULT_COLOR = COLORS[0].value;

// Понимает «#8C242B», «8c242b» и «#abc», возвращает вид «#8c242b».
// Если это не цвет — null
export function parseHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const hex = match[1].toLowerCase();
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`;
}

// Любой правильный цвет остаётся как есть, всё остальное заменяется на первый
export const paletteColor = (value: unknown): string => parseHex(value) ?? DEFAULT_COLOR;

// Один и тот же файл работает дважды: как окно и как фоновый скрипт
export const IS_BACKGROUND = new URLSearchParams(window.location.search).has("background");

export type ThreadPart = "rope" | "shadow";

export type ThreadData = {
  aId: string; // id пина в начале
  bId: string; // id пина в конце
  a: Vector2;
  b: Vector2;
  s: number; // масштаб под сетку сцены
};

export const SNAP_RADIUS = 40; // радиус «примагничивания» нити к пину
export const DUST = "#cbbf9f"; // цвет пыли и выгоревших волокон
