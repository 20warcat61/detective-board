import { ANGLE_LIMIT } from "../ui/pinShape";

// Случайный наклон нового пина в градусах. 0 — шляпкой вверх, плюс — по часовой.
// ANGLE_LIMIT = 90: шляпка смотрит только в верхнюю половину — влево, вверх или вправо
export const randomPinAngle = (): number =>
  Math.round(Math.random() * 2 * ANGLE_LIMIT - ANGLE_LIMIT);
