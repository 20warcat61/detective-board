import OBR from "@owlbear-rodeo/sdk";
import { GROUP_KEY, THREAD_KEY } from "../constants";
import type { ThreadData } from "../constants";
import { partsOf } from "./thread";

export async function deleteSelected(): Promise<void> {
  const selection = (await OBR.player.getSelection()) ?? [];
  const items = await OBR.scene.items.getItems();

  const roots = new Set(
    items.filter((i) => selection.includes(i.id) && i.metadata[GROUP_KEY]).map((i) => i.id),
  );
  if (roots.size === 0) {
    await OBR.notification.show("Сначала выделите пин или нить на карте.");
    return;
  }

  // Вместе с пином удаляем привязанные к нему нити
  for (const item of items) {
    const data = item.metadata[THREAD_KEY] as ThreadData | undefined;
    if (data && (roots.has(data.aId) || roots.has(data.bId))) roots.add(item.id);
  }

  await OBR.scene.items.deleteItems(
    [...roots].flatMap((id) => partsOf(items, id).map((i) => i.id)),
  );
}

export async function clearBoard(): Promise<void> {
  const items = await OBR.scene.items.getItems((i) => i.metadata[GROUP_KEY] !== undefined);
  await OBR.scene.items.deleteItems(items.map((i) => i.id));
}
