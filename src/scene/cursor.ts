import OBR from "@owlbear-rodeo/sdk";
import type { Item, Vector2 } from "@owlbear-rodeo/sdk";
import { PIN_ANGLE } from "../ui/pinShape";
import { getScale, round } from "../util";
import { buildPin } from "./pin";

// Полупрозрачный пин под курсором. Он лежит в local — его видите только вы.

// Настройки покачивания
const MAX_TILT = 25; // самый сильный наклон, градусы
const TILT_PER_SPEED = 0.02; // градусы наклона на 1 пиксель экрана в секунду
const VERTICAL_PART = 0.5; // доля наклона от движения вверх-вниз (0 — не наклоняет)
const STIFFNESS = 120; // жёсткость «пружины»: больше — быстрее возвращается
const DAMPING = 11; // затухание: меньше — дольше качается
const SPEED_SMOOTHING = 0.06; // сглаживание скорости курсора, секунды
const TICK_MS = 16; // пауза между кадрами, миллисекунды
const JUMP = 300; // скачок курсора больше этого (пиксели) — не движение, не наклоняем

// Что нужно показать (null — ничего)
let wanted: { position: Vector2; color: string } | null = null;
// Что сейчас добавлено на карту
let ghost: { items: Item[]; color: string; epoch: number } | null = null;
let epoch = 0; // растёт при каждом скрытии: старый призрак надо создать заново
let running = false; // идёт ли цикл анимации

// Состояние физики
let position: Vector2 = { x: 0, y: 0 }; // где призрак нарисован
let velocity: Vector2 = { x: 0, y: 0 }; // скорость курсора, пиксели экрана в секунду
let angle = 0; // наклон, градусы
let spin = 0; // скорость поворота, градусы в секунду
let lastTime = 0; // когда был прошлый кадр
let zoom = 1; // масштаб карты на экране
let zoomTime = 0; // когда его спрашивали
let resting = true; // призрак стоит ровно и не качается

// Вызывается при каждом движении мыши
export function showCursor(pointer: Vector2, color: string): void {
  wanted = { position: pointer, color };
  void run();
}

// Вызывается при смене режима, инструмента или сцены
export function hideCursor(): void {
  wanted = null;
  epoch++;
  void run();
}

const isOutdated = () =>
  ghost !== null && (!wanted || ghost.color !== wanted.color || ghost.epoch !== epoch);

function needsWork(): boolean {
  if (isOutdated()) return true;
  if (!wanted) return false;
  if (!ghost) return true;
  return !resting || wanted.position.x !== position.x || wanted.position.y !== position.y;
}

// Единственное место, где меняется призрак. Цикл всегда один, поэтому двойников
// не бывает. Когда делать нечего, он останавливается и таймеры не работают
async function run(): Promise<void> {
  if (running) return;
  running = true;
  try {
    while (needsWork()) {
      if (isOutdated()) await remove();
      else if (!ghost) await create();
      else await animate();
      // Следующий кадр — только после ответа на предыдущий, очередь не копится
      await new Promise((resolve) => setTimeout(resolve, TICK_MS));
    }
  } catch (error) {
    console.error(error);
    wanted = null;
    await remove().catch(() => {});
  } finally {
    running = false;
  }
}

async function remove(): Promise<void> {
  if (!ghost) return;
  // Если сцену закрыли, local уже очищен самим Owlbear
  if (await OBR.scene.isReady()) {
    await OBR.scene.local.deleteItems(ghost.items.map((item) => item.id));
  }
  ghost = null;
}

async function create(): Promise<void> {
  const startEpoch = epoch;
  const [gridScale, viewScale] = await Promise.all([getScale(), OBR.viewport.getScale()]);
  // Пока ждали ответа, курсор могли спрятать
  if (!wanted || epoch !== startEpoch) return;

  position = wanted.position;
  velocity = { x: 0, y: 0 };
  angle = 0;
  spin = 0;
  resting = true;
  lastTime = zoomTime = performance.now();
  zoom = viewScale;

  const items = buildPin({
    position,
    color: wanted.color,
    scale: gridScale,
    ghost: true,
  }).map((item): Item => ({
    ...item,
    disableHit: true, // не перехватывает клики
    locked: true,
    disableAutoZIndex: true,
    zIndex: item.zIndex + 1e12, // всегда поверх настоящих пинов
    // Все детали двигаем сами, чтобы Owlbear не сдвинул прикреплённые второй раз
    disableAttachmentBehavior: ["POSITION", "ROTATION", "SCALE"],
  }));

  // Запоминаем до добавления: если что-то пойдёт не так, всё равно удалим
  ghost = { items, color: wanted.color, epoch: startEpoch };
  await OBR.scene.local.addItems(items);
}

// Считает наклон: пружина тянет пин к наклону, который зависит от скорости
function sway(dx: number, dy: number, dt: number): void {
  const blend = 1 - Math.exp(-dt / SPEED_SMOOTHING);
  velocity = {
    x: velocity.x + (dx / dt - velocity.x) * blend,
    y: velocity.y + (dy / dt - velocity.y) * blend,
  };

  // Минус — наклон в сторону, обратную движению
  const push = -(velocity.x + velocity.y * VERTICAL_PART) * TILT_PER_SPEED;
  const target = Math.max(-MAX_TILT, Math.min(MAX_TILT, push));

  const step = Math.min(dt, 0.05); // большой шаг «взорвал» бы пружину
  spin += (STIFFNESS * (target - angle) - DAMPING * spin) * step;
  angle += spin * step;

  const speed = Math.hypot(velocity.x, velocity.y);
  resting =
    dx === 0 && dy === 0 && speed < 5 && Math.abs(angle) < 0.1 && Math.abs(spin) < 1;
  if (resting) {
    velocity = { x: 0, y: 0 };
    angle = 0;
    spin = 0;
  }
}

// Один кадр: сдвигает призрак к курсору и наклоняет
async function animate(): Promise<void> {
  if (performance.now() - zoomTime > 250) {
    zoomTime = performance.now();
    zoom = await OBR.viewport.getScale();
  }
  if (!wanted || !ghost) return;

  const now = performance.now();
  // После покоя считаем, что прошёл один кадр, а не всё время простоя
  const dt = resting ? TICK_MS / 1000 : Math.max((now - lastTime) / 1000, 0.001);
  lastTime = now;

  const next = wanted.position;
  let dx = (next.x - position.x) * zoom;
  let dy = (next.y - position.y) * zoom;
  if (Math.hypot(dx, dy) > JUMP) dx = dy = 0;
  sway(dx, dy, dt);
  position = next;

  // Качается вокруг острия, поэтому остриё всегда точно под курсором
  const rotation = PIN_ANGLE + round(angle);
  await OBR.scene.local.updateItems(
    ghost.items,
    (drafts) => {
      for (const draft of drafts) {
        draft.position = next;
        draft.rotation = rotation;
      }
    },
    true, // быстрое обновление: годится для позиции и поворота
  );
  // SDK сравнивает с нашей копией, поэтому держим её свежей
  ghost.items = ghost.items.map((item) => ({ ...item, position: next, rotation }));
}
