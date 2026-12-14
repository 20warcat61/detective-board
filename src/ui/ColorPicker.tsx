import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { COLORS, parseHex } from "../constants";
import { hexToHsv, hsvToHex } from "./color";
import type { Hsv } from "./color";
import { PIN_ANGLE, PIN_BOX, bodySegments, overlayFile, placed, toSvgPath } from "./pinShape";

// Темнее этого круг не показываем и не выбираем, иначе на нём всё чёрное
const WHEEL_MIN_BRIGHTNESS = 0.4;

type Props = {
  color: string; // всегда в виде «#rrggbb»
  onChange: (color: string) => void;
};

export default function ColorPicker({ color, onChange }: Props) {
  const [saved, setSaved] = useState<Hsv>(() => hexToHsv(color));
  const [draft, setDraft] = useState<string | null>(null); // то, что сейчас печатают в поле

  // Помним тон отдельно, чтобы он не терялся на чёрном и белом.
  // Если цвет поменяли снаружи, берём его
  const hsv = hsvToHex(saved) === color ? saved : hexToHsv(color);

  const pick = (next: Hsv) => {
    setSaved(next);
    onChange(hsvToHex(next));
  };
  const pickHex = (hex: string) => pick(hexToHsv(hex));
  // Выбор на круге отменяет недопечатанный код, иначе поле вернуло бы старый цвет
  const pickByHand = (next: Hsv) => {
    setDraft(null);
    pick(next);
  };

  const shown = Math.max(hsv.v, WHEEL_MIN_BRIGHTNESS);

  const pickOnWheel = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const radius = box.width / 2;
    const x = event.clientX - box.left - radius;
    const y = event.clientY - box.top - radius;
    pickByHand({
      h: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
      s: Math.min(1, Math.hypot(x, y) / radius),
      v: shown,
    });
  };

  // Стрелки: влево-вправо — тон, вверх-вниз — насыщенность
  const onWheelKey = (event: KeyboardEvent) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-6, 0],
      ArrowRight: [6, 0],
      ArrowUp: [0, 0.05],
      ArrowDown: [0, -0.05],
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    pickByHand({
      h: (hsv.h + step[0] + 360) % 360,
      s: Math.max(0, Math.min(1, hsv.s + step[1])),
      v: shown,
    });
  };

  const angle = (hsv.h * Math.PI) / 180;
  const sampleUrl = new URL(overlayFile(), window.location.href).href;

  return (
    <div className="picker">
      <div className="picker-top">
        <div className="dial">
          <svg className="dial-ticks" viewBox="-58 -58 116 116" aria-hidden="true">
            {Array.from({ length: 48 }, (_, i) => (
              <line
                key={i}
                y1={-57}
                y2={i % 4 === 0 ? -52 : -54.5}
                transform={`rotate(${i * 7.5})`}
              />
            ))}
          </svg>
          <div
            className="wheel"
            role="slider"
            tabIndex={0}
            aria-label="Цветовой круг"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            aria-valuetext={color}
            onKeyDown={onWheelKey}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pickOnWheel(event);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) pickOnWheel(event);
            }}
          >
            {/* затемнение под выбранную яркость: круг показывает настоящие цвета */}
            <div className="wheel-shade" style={{ opacity: 1 - shown }} />
            <div
              className="wheel-mark"
              style={{
                left: `${50 + Math.sin(angle) * hsv.s * 50}%`,
                top: `${50 - Math.cos(angle) * hsv.s * 50}%`,
              }}
            />
          </div>
        </div>

        <div className="sample">
          {/* Образец: ровно так пин будет выглядеть на карте */}
          <svg viewBox="-40 -82 112 94" role="img" aria-label="Образец пина">
            <g transform={`rotate(${PIN_ANGLE})`}>
              <path d={toSvgPath(bodySegments(placed()))} fill={color} />
              <image
                href={sampleUrl}
                x={PIN_BOX.x}
                y={PIN_BOX.y}
                width={PIN_BOX.width}
                height={PIN_BOX.height}
              />
            </g>
          </svg>
          <input
            className="hex"
            aria-label="Код цвета"
            spellCheck={false}
            maxLength={7}
            value={draft ?? color}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const text = event.target.value;
              setDraft(text);
              // применяем сразу, когда набраны все шесть знаков
              const hex = parseHex(text);
              if (hex && text.replace("#", "").length === 6) pickHex(hex);
            }}
            onBlur={() => {
              const hex = parseHex(draft);
              if (hex) pickHex(hex);
              setDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        </div>
      </div>

      <label className="brightness">
        <span>яркость</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(hsv.v * 100)}
          style={{
            background: `linear-gradient(90deg, #000, ${hsvToHex({ ...hsv, v: 1 })})`,
          }}
          onChange={(event) => pick({ ...hsv, v: Number(event.target.value) / 100 })}
        />
      </label>

      <div className="presets">
        {COLORS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            className="preset"
            title={preset.name}
            aria-label={preset.name}
            aria-pressed={color === preset.value}
            style={{ background: preset.value }}
            onClick={() => pickHex(preset.value)}
          />
        ))}
      </div>
    </div>
  );
}
