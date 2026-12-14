import OBR, { buildImage, buildPath, Command } from "@owlbear-rodeo/sdk";
import type { Image, Item, PathCommand, Vector2 } from "@owlbear-rodeo/sdk";
import { GROUP_KEY, PIN_KEY, paletteColor } from "../constants";
import {
  IMAGE_SCALE,
  PIN_ANGLE,
  PIN_BOX,
  bodySegments,
  overlayFile,
  placed,
} from "../ui/pinShape";
import type { Segment } from "../ui/pinShape";
import { getScale } from "../util";

// Пин состоит из двух деталей:
// 1) корпус — векторный силуэт, залитый любым цветом. Это главная деталь;
// 2) прозрачная картинка поверх: тень, игла, объём, грязь и царапины.
// Картинки рисует scripts/make-pins.mjs.

function toCommands(segments: Segment[]): PathCommand[] {
  return segments.map((segment): PathCommand => {
    switch (segment[0]) {
      case "M":
        return [Command.MOVE, segment[1], segment[2]];
      case "L":
        return [Command.LINE, segment[1], segment[2]];
      case "C":
        return [Command.CUBIC, segment[1], segment[2], segment[3], segment[4], segment[5], segment[6]];
      case "Z":
        return [Command.CLOSE];
    }
  });
}

// Только собирает детали пина, на карту ничего не добавляет.
// position — точка прокола (остриё иглы). Все пины наклонены на PIN_ANGLE.
// scale: DPI сетки / 150. ghost: полупрозрачный «призрак» под курсором
export function buildPin(o: {
  position: Vector2;
  color: string;
  scale: number;
  ghost?: boolean;
}): Item[] {
  const ghost = o.ghost ?? false;
  const rootId = crypto.randomUUID();
  const z = Date.now();

  // Корпус: за него пин выделяют, двигают и удаляют
  const body = buildPath()
    .id(rootId)
    .position(o.position)
    .rotation(PIN_ANGLE)
    .commands(toCommands(bodySegments(placed(o.scale))))
    .fillRule("nonzero")
    .fillColor(paletteColor(o.color))
    .fillOpacity(ghost ? 0.45 : 1)
    .strokeOpacity(0)
    .strokeWidth(0)
    .layer("ATTACHMENT")
    .zIndex(z)
    .disableAutoZIndex(true)
    .disableHit(ghost)
    .locked(false)
    .name("Пин")
    .metadata(ghost ? {} : { [GROUP_KEY]: rootId, [PIN_KEY]: true })
    .build();

  // Полный адрес картинки: работает и когда расширение лежит в подпапке
  const url = new URL(overlayFile(ghost), window.location.href).href;

  // dpi картинки подобран так, что под сетку сцены она масштабируется сама
  const overlay = buildImage(
    {
      url,
      mime: "image/png",
      width: PIN_BOX.width * IMAGE_SCALE,
      height: PIN_BOX.height * IMAGE_SCALE,
    },
    {
      dpi: 150 * IMAGE_SCALE,
      offset: { x: -PIN_BOX.x * IMAGE_SCALE, y: -PIN_BOX.y * IMAGE_SCALE },
    },
  )
    .position(o.position)
    .rotation(PIN_ANGLE)
    .attachedTo(rootId)
    .layer("ATTACHMENT")
    .zIndex(z + 1)
    .disableAutoZIndex(true)
    .disableHit(true)
    .locked(false)
    .name("Пин")
    .metadata(ghost ? {} : { [GROUP_KEY]: rootId })
    .build();

  return [body, overlay];
}

export async function createPin(
  pos: Vector2,
  color: string,
): Promise<{ id: string; position: Vector2 } | null> {
  const items = buildPin({
    position: pos,
    color,
    scale: await getScale(),
  });

  // Проверяем, что картинка на месте, иначе на карте будет «Image Unavailable»
  const { url } = (items[1] as Image).image;
  const response = await fetch(url);
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
    await OBR.notification.show(`Нет картинки пина: ${url}`, "ERROR");
    return null;
  }

  await OBR.scene.items.addItems(items);
  return { id: items[0].id, position: pos };
}
