import OBR from "@owlbear-rodeo/sdk";
import type { Vector2 } from "@owlbear-rodeo/sdk";

export const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);

// Затемняет цвет: 0.6 = оставить 60% яркости
export function darken(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((n >> shift) & 255) * factor)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

// Смешивает два цвета: 0.3 = взять 30% второго
export function mix(hex: string, other: string, amount: number): string {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(other.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

// Масштаб: размеры подобраны для сетки 150 DPI
export async function getScale(): Promise<number> {
  const dpi = await OBR.scene.grid.getDpi();
  return dpi / 150;
}

export const random = (min: number, max: number) => min + Math.random() * (max - min);
export const round = (n: number) => Math.round(n * 10) / 10;
