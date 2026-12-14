import { useEffect, useRef, useState } from "react";
import OBR from "@owlbear-rodeo/sdk";
import { DEFAULT_COLOR, PIN_MODE, THREAD_MODE, TOOL_ID, paletteColor } from "../constants";
import { clearBoard, deleteSelected } from "../scene/board";
import ColorPicker from "./ColorPicker";
import "./panel.css";

const SEND_PAUSE = 120; // не чаще раза в столько миллисекунд отправляем цвет

let nextColor: string | null = null;
let sendTimer: number | undefined;

// Пока ведут по цветовому кругу, цвет меняется очень часто. Отправляем его
// в Owlbear с паузами, но самое последнее значение доходит всегда
function sendColor(color: string): void {
  nextColor = color;
  if (sendTimer !== undefined) return;
  const tick = () => {
    if (nextColor === null) {
      sendTimer = undefined;
      return;
    }
    void OBR.tool.setMetadata(TOOL_ID, { color: nextColor }).catch(() => {});
    nextColor = null;
    sendTimer = window.setTimeout(tick, SEND_PAUSE);
  };
  tick();
}

const MODES = [
  { id: PIN_MODE, title: "Поставить пин", hint: "один клик" },
  { id: THREAD_MODE, title: "Натянуть нить", hint: "два клика" },
];

export default function Panel() {
  const [ready, setReady] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [isGM, setIsGM] = useState(false);
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [activeMode, setActiveMode] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState("");
  const confirmTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe: Array<() => void> = [];

    // Какой из наших режимов сейчас включён
    const refreshMode = async () => {
      const tool = await OBR.tool.getActiveTool();
      const mode = tool === TOOL_ID ? await OBR.tool.getActiveToolMode() : "";
      setActiveMode(mode ?? "");
    };

    OBR.onReady(() => {
      if (cancelled) return;
      setReady(true);
      void OBR.scene.isReady().then(setSceneReady);
      void OBR.player.getRole().then((role) => setIsGM(role === "GM"));
      void OBR.tool
        .getMetadata(TOOL_ID)
        .then((meta) => {
          setColor(paletteColor(meta?.color));
        })
        .catch(() => {});
      void refreshMode();
      unsubscribe.push(
        OBR.scene.onReadyChange(setSceneReady),
        OBR.tool.onToolChange(() => void refreshMode()),
        OBR.tool.onToolModeChange(() => void refreshMode()),
      );
    });

    return () => {
      cancelled = true;
      unsubscribe.forEach((off) => off());
      window.clearTimeout(confirmTimer.current);
    };
  }, []);

  const chooseColor = (value: string) => {
    setColor(value);
    if (ready) sendColor(value);
  };

  const chooseMode = async (mode: string) => {
    setError("");
    try {
      await OBR.tool.setMetadata(TOOL_ID, { color });
      await OBR.tool.activateTool(TOOL_ID);
      await OBR.tool.activateMode(TOOL_ID, mode);
      if ((await OBR.tool.getActiveTool()) !== TOOL_ID) throw new Error("no tool");
      setActiveMode(mode);
    } catch {
      setError(
        'Инструмент не найден. Проверьте строку "background_url" в manifest.json и переустановите расширение.',
      );
    }
  };

  const run = async (action: () => Promise<void>) => {
    setError("");
    try {
      await action();
    } catch {
      setError("Не получилось удалить. Проверьте, разрешено ли игрокам менять сцену.");
    }
  };

  // «Очистить всё» срабатывает только со второго нажатия
  const onClear = () => {
    window.clearTimeout(confirmTimer.current);
    if (!confirmClear) {
      setConfirmClear(true);
      confirmTimer.current = window.setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setConfirmClear(false);
    void run(clearBoard);
  };

  const disabled = !ready || !sceneReady;

  let status = "Выберите, что делать. Двигать пины удобнее инструментом «Перемещение».";
  if (activeMode === PIN_MODE) {
    status = "Кликните по карте. Если удалить пин, исчезнут и его нити.";
  }
  if (activeMode === THREAD_MODE) {
    status = "Кликните начало и конец нити: по пинам или по карте. Esc — отмена.";
  }
  if (!ready) status = "Нет связи с Owlbear Rodeo.";
  else if (!sceneReady) status = "Сначала откройте сцену.";

  return (
    <main className="panel">
      <h1>Детективная доска</h1>

      <div className="modes">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            className="mode"
            aria-pressed={activeMode === mode.id}
            disabled={disabled}
            onClick={() => void chooseMode(mode.id)}
          >
            {/* квадрат как в анкете: у включённого режима закрашен выбранным цветом */}
            <span
              className="mode-box"
              style={activeMode === mode.id ? { background: color } : undefined}
            />
            <span className="mode-title">{mode.title}</span>
            <span className="mode-hint">{mode.hint}</span>
          </button>
        ))}
      </div>

      <ColorPicker color={color} onChange={chooseColor} />

      <div className="actions">
        <button type="button" disabled={disabled} onClick={() => void run(deleteSelected)}>
          Удалить выделенное
        </button>
        {isGM && (
          <button
            type="button"
            className={confirmClear ? "danger armed" : "danger"}
            disabled={disabled}
            onClick={onClear}
          >
            {confirmClear ? "Точно очистить?" : "Очистить всё"}
          </button>
        )}
      </div>

      <p className={error ? "status error" : "status"} role="status">
        {error || status}
      </p>
    </main>
  );
}
