import OBR, { buildPath, Command, isPath } from "@owlbear-rodeo/sdk";
import type { Item, Path, PathCommand, Vector2 } from "@owlbear-rodeo/sdk";
import { DUST, GROUP_KEY, PART_KEY, THREAD_KEY } from "../constants";
import type { ThreadData, ThreadPart } from "../constants";
import { darken, distance, getScale, mix, round } from "../util";

// Бечёвка одним контуром: лента-основа (заливка) и поверх неё тёмные
// витки с ворсинками (обводка). «Случайность» считается по номеру штриха,
// чтобы при перетаскивании пина узор не менялся
function ropeCommands(a: Vector2, c: Vector2, b: Vector2, s: number): PathCommand[] {
  // Разбиваем кривую на мелкие отрезки и измеряем длину
  const points: Vector2[] = [];
  const lengths: number[] = [0];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const u = 1 - t;
    points.push({
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    });
    if (i > 0) lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  }
  const total = lengths[80];

  // Даёт функцию «точка на расстоянии d от начала, сдвинутая вдоль и поперёк»
  const frame = (d: number) => {
    let i = 1;
    while (i < 80 && lengths[i] < d) i++;
    const from = points[i - 1];
    const to = points[i];
    const len = distance(from, to) || 1;
    const k = (d - lengths[i - 1]) / len;
    const x = from.x + (to.x - from.x) * k;
    const y = from.y + (to.y - from.y) * k;
    const tx = (to.x - from.x) / len;
    const ty = (to.y - from.y) / len;
    return (along: number, across: number): [number, number] => [
      round(x + tx * along - ty * across),
      round(y + ty * along + tx * across),
    ];
  };

  const noise = (n: number) => {
    const v = Math.sin(n * 91.7) * 43758.5453;
    return v - Math.floor(v); // число от 0 до 1
  };

  // 1. Лента-основа: идём по одному краю и возвращаемся по другому
  const half = 3.6 * s;
  const left: PathCommand[] = [];
  const right: PathCommand[] = [];
  for (let i = 0; i <= 50; i++) {
    const at = frame((total * i) / 50);
    left.push([i === 0 ? Command.MOVE : Command.LINE, ...at(0, half)]);
    right.unshift([Command.LINE, ...at(0, -half)]);
  }
  const commands: PathCommand[] = [...left, ...right, [Command.CLOSE]];

  // 2. Косые витки
  const step = Math.max(6.5 * s, total / 200);
  for (let n = 1, d = step / 2; d < total; n++, d += step) {
    const at = frame(d);
    const along = (3.6 + noise(n) * 1.8) * s;
    const across = (2.9 + noise(n + 5) * 0.7) * s;
    commands.push([Command.MOVE, ...at(-along, -across)], [Command.LINE, ...at(along, across)]);
  }

  // 3. Торчащие ворсинки
  const hairStep = Math.max(29 * s, total / 80);
  for (let n = 1, d = hairStep / 3; d < total; n++, d += hairStep) {
    const at = frame(d);
    const side = noise(n + 11) > 0.5 ? 1 : -1;
    const reach = (5.5 + noise(n + 3) * 2.5) * s;
    // ворсинка отходит почти вдоль нити
    const drift = (noise(n + 7) > 0.5 ? 1 : -1) * (7 + noise(n + 2) * 5) * s;
    commands.push([Command.MOVE, ...at(0, side * 3 * s)], [Command.LINE, ...at(drift, side * reach)]);
  }

  return commands;
}

// Кривая с провисанием: сама бечёвка или её тень
function threadCommands(a: Vector2, b: Vector2, s: number, part: ThreadPart): PathCommand[] {
  const sag = Math.min(Math.max(distance(a, b) * 0.2, 14 * s), 160 * s);
  const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };

  if (part === "rope") return ropeCommands(a, c, b, s);

  // Тень лежит чуть правее и ниже
  const dx = 6 * s;
  const dy = 10 * s;
  return [
    [Command.MOVE, a.x + dx, a.y + dy],
    [Command.QUAD, c.x + dx, c.y + dy + 8 * s, b.x + dx, b.y + dy],
  ];
}

export async function createThread(
  from: { id: string; position: Vector2 },
  to: { id: string; position: Vector2 },
  color: string,
): Promise<void> {
  const s = await getScale();
  const rootId = crypto.randomUUID();
  // Нити всегда ниже пинов: у пинов zIndex = Date.now()
  const z = Math.floor(Date.now() / 10);
  const data: ThreadData = {
    aId: from.id,
    bId: to.id,
    a: from.position,
    b: to.position,
    s,
  };

  const line = (part: ThreadPart) =>
    buildPath()
      .position({ x: 0, y: 0 })
      .commands(threadCommands(from.position, to.position, s, part))
      .layer("ATTACHMENT")
      .disableAutoZIndex(true)
      .locked(false)
      .name("Нить");

  // Бечёвка — главный объект: по ней нить выделяют и удаляют
  const rope = line("rope")
    .id(rootId)
    .fillRule("nonzero")
    .fillColor(mix(color, DUST, 0.3))
    .fillOpacity(1)
    .strokeColor(darken(color, 0.28))
    .strokeOpacity(1)
    .strokeWidth(1.9 * s)
    .zIndex(z)
    .disableHit(false)
    .metadata({ [GROUP_KEY]: rootId, [PART_KEY]: "rope", [THREAD_KEY]: data })
    .build();

  const shadow = line("shadow")
    .fillOpacity(0)
    .strokeColor("#0b0805")
    .strokeOpacity(0.35)
    .strokeWidth(9 * s)
    .zIndex(1)
    .attachedTo(rootId)
    .disableHit(true)
    .metadata({ [GROUP_KEY]: rootId, [PART_KEY]: "shadow" })
    .build();

  await OBR.scene.items.addItems([rope, shadow]);
}

// Главная деталь и всё, что к ней прикреплено
export const partsOf = (items: Item[], rootId: string) =>
  items.filter((i) => i.id === rootId || i.attachedTo === rootId);

// Следит за пинами: удаляет «осиротевшие» нити и тянет остальные за пинами
export async function syncThreads(items: Item[]): Promise<void> {
  const me = OBR.player.id;
  const byId = new Map(items.map((item) => [item.id, item]));
  const orphans: string[] = [];

  for (const root of items) {
    const data = root.metadata[THREAD_KEY] as ThreadData | undefined;
    if (!data?.aId || !data.bId) continue;

    const pinA = byId.get(data.aId);
    const pinB = byId.get(data.bId);

    // Хотя бы одного пина больше нет — нить удаляется целиком
    if (!pinA || !pinB) {
      orphans.push(...partsOf(items, root.id).map((i) => i.id));
      continue;
    }

    // Где концы нити сейчас (с учётом того, что саму нить могли подвинуть)
    const nowA = { x: data.a.x + root.position.x, y: data.a.y + root.position.y };
    const nowB = { x: data.b.x + root.position.x, y: data.b.y + root.position.y };
    const a = pinA.position;
    const b = pinB.position;

    if (distance(a, nowA) < 0.5 && distance(b, nowB) < 0.5) continue;

    // Обновляет только тот, кто двигал, чтобы клиенты не мешали друг другу
    const movedByMe = [root, pinA, pinB].some((i) => i.lastModifiedUserId === me);
    if (!movedByMe) continue;

    await OBR.scene.items.updateItems<Path>(partsOf(items, root.id).filter(isPath), (drafts) => {
      for (const draft of drafts) {
        const part = draft.metadata[PART_KEY] as ThreadPart;
        draft.position = { x: 0, y: 0 };
        draft.commands = threadCommands(a, b, data.s, part);
        if (draft.id === root.id) {
          draft.metadata[THREAD_KEY] = { ...data, a, b };
        }
      }
    });
  }

  if (orphans.length > 0) await OBR.scene.items.deleteItems(orphans);
}
