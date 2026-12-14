import OBR from "@owlbear-rodeo/sdk";
import type { ToolContext, ToolEvent } from "@owlbear-rodeo/sdk";
import { DEFAULT_COLOR, PIN_MODE, THREAD_MODE, TOOL_ID, paletteColor } from "../constants";
import { cancelThread, handlePinClick, handleThreadClick } from "./clicks";
import { hideCursor, showCursor } from "./cursor";

export async function registerTool(): Promise<void> {
  // Полный адрес значка: работает и когда расширение лежит в подпапке
  const icon = new URL("icon.svg", window.location.href).href;

  await OBR.tool.create({
    id: TOOL_ID,
    icons: [{ icon, label: "Детективная доска" }],
    defaultMode: PIN_MODE,
    defaultMetadata: { color: DEFAULT_COLOR },
  });

  const showError = () => {
    void OBR.notification.show(
      "Не получилось. Проверьте, открыта ли сцена и разрешено ли игрокам рисовать.",
      "ERROR",
    );
  };

  // Полупрозрачный пин следует за мышью, в том числе с зажатой кнопкой
  const followCursor = (context: ToolContext, event: ToolEvent) => {
    showCursor(event.pointerPosition, paletteColor(context.metadata.color));
  };

  await OBR.tool.createMode({
    id: PIN_MODE,
    icons: [{ icon, label: "Поставить пин", filter: { activeTools: [TOOL_ID] } }],
    cursors: [{ cursor: "crosshair" }],
    onToolClick: async (context, event) => {
      const color = paletteColor(context.metadata.color);
      try {
        return await handlePinClick(event, color);
      } catch {
        showError();
        return false;
      }
    },
    onToolDoubleClick: () => false,
    onToolMove: followCursor,
    onToolDragMove: followCursor,
    onDeactivate: hideCursor,
  });

  await OBR.tool.createMode({
    id: THREAD_MODE,
    icons: [{ icon, label: "Натянуть нить", filter: { activeTools: [TOOL_ID] } }],
    cursors: [{ cursor: "crosshair" }],
    onToolClick: async (context, event) => {
      const color = paletteColor(context.metadata.color);
      try {
        await handleThreadClick(event, color);
      } catch {
        showError();
      }
      return false;
    },
    onToolDoubleClick: () => false,
    onKeyDown: (_context, event) => {
      if (event.key === "Escape") void cancelThread();
    },
    onToolMove: followCursor,
    onToolDragMove: followCursor,
    onDeactivate: () => {
      hideCursor();
      void cancelThread();
    },
  });
}
