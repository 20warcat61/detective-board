import OBR, { buildShape } from "@owlbear-rodeo/sdk";
import type { ToolEvent } from "@owlbear-rodeo/sdk";
import { GROUP_KEY, ID, PIN_KEY, SNAP_RADIUS } from "../constants";
import { distance, getScale } from "../util";
import { createPin } from "./pin";
import { createThread } from "./thread";

let firstPinId: string | null = null;
let clickQueue: Promise<void> = Promise.resolve();
const MARKER_ID = `${ID}/marker`;

export async function cancelThread(): Promise<void> {
  firstPinId = null;
  if (await OBR.scene.isReady()) {
    await OBR.scene.local.deleteItems([MARKER_ID]);
  }
}

export async function handlePinClick(event: ToolEvent, color: string): Promise<boolean> {
  // Клик по уже существующему пину или нити — просто выделяем его
  if (event.target?.metadata[GROUP_KEY]) return true;

  await createPin(event.pointerPosition, color);
  return false;
}

// Берёт пин, по корпусу которого кликнули или чьё остриё рядом, иначе ставит новый
async function pinAt(event: ToolEvent, color: string) {
  const s = await getScale();
  const click = event.pointerPosition;
  const pins = await OBR.scene.items.getItems((i) => i.metadata[PIN_KEY] === true);
  const near =
    pins.find((p) => p.id === event.target?.id) ??
    pins
      .filter((p) => distance(p.position, click) <= SNAP_RADIUS * s)
      .sort((p, q) => distance(p.position, click) - distance(q.position, click))[0];

  return near ?? (await createPin(click, color));
}

async function threadClick(event: ToolEvent, color: string): Promise<void> {
  const pin = await pinAt(event, color);
  if (!pin) return;

  // Первый пин мог быть удалён, пока выбирали второй
  const [start] = firstPinId ? await OBR.scene.items.getItems([firstPinId]) : [];

  if (!start) {
    await cancelThread();
    firstPinId = pin.id;
    const s = await getScale();
    // Кружок-подсказка, виден только вам
    const marker = buildShape()
      .id(MARKER_ID)
      .shapeType("CIRCLE")
      .width(84 * s)
      .height(84 * s)
      .position(pin.position)
      .fillOpacity(0)
      .strokeColor(color)
      .strokeWidth(5 * s)
      .strokeDash([12 * s, 8 * s])
      .layer("POINTER")
      .disableHit(true)
      .build();
    await OBR.scene.local.addItems([marker]);
    await OBR.notification.show("Начало нити выбрано. Кликните вторую точку (Esc — отмена).");
    return;
  }

  await cancelThread();

  // Повторный клик по тому же пину отменяет нить
  if (start.id !== pin.id) await createThread(start, pin, color);
}

// Клики обрабатываются строго по очереди, даже если кликать очень быстро
export function handleThreadClick(event: ToolEvent, color: string): Promise<void> {
  const result = clickQueue.then(() => threadClick(event, color));
  clickQueue = result.catch(() => {});
  return result;
}

// Сбрасывается при смене сцены
export const resetThread = () => {
  firstPinId = null;
};
