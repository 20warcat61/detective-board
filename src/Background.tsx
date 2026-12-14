import { useEffect } from "react";
import OBR from "@owlbear-rodeo/sdk";
import { TOOL_ID } from "./constants";
import { resetThread } from "./scene/clicks";
import { hideCursor } from "./scene/cursor";
import { syncThreads } from "./scene/thread";
import { registerTool } from "./scene/tool";

export default function Background() {
  useEffect(() => {
    let cancelled = false;
    const unsubscribe: Array<() => void> = [];

    OBR.onReady(() => {
      if (cancelled) return;
      void registerTool();
      unsubscribe.push(
        OBR.scene.items.onChange((items) => void syncThreads(items).catch(console.error)),
        OBR.scene.onReadyChange(() => {
          resetThread();
          hideCursor();
        }),
        // Перешли на другой инструмент — убираем пин под курсором
        OBR.tool.onToolChange((tool) => {
          if (tool !== TOOL_ID) hideCursor();
        }),
      );
    });

    return () => {
      cancelled = true;
      unsubscribe.forEach((off) => off());
      hideCursor();
    };
  }, []);

  return null;
}
