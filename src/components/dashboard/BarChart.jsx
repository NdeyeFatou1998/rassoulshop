/**
 * Histogramme (barres simples ou empilées) sans bibliothèque.
 * Survol, clavier ou toucher : la bulle donne le détail de la barre.
 */

import { useState } from "react";
import { compact } from "./format";

const HEIGHT = 180;

/** Graduations « rondes » : 0, pas, 2×pas… jusqu'au-dessus du maximum */
function ticksFor(max) {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw));
  const ticks = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

export default function BarChart({ data, format, onSelect }) {
  const [active, setActive] = useState(null);
  const totals = data.map((d) => d.segments.reduce((n, s) => n + s.value, 0));
  const ticks = ticksFor(Math.max(...totals, 0));
  const top = ticks[ticks.length - 1];
  const shown = active != null ? data[active] : null;

  return (
    <div className="flex gap-2 pt-6">
      <div className="relative w-10 shrink-0" style={{ height: HEIGHT }}>
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-0 translate-y-1/2 text-[10px] tabular-nums text-neutral-500"
            style={{ bottom: `${(t / top) * 100}%` }}
          >
            {compact(t)}
          </span>
        ))}
      </div>

      <div className="flex-1 min-w-0">
        <div className="relative" style={{ height: HEIGHT }} onMouseLeave={() => setActive(null)}>
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute inset-x-0 border-t border-black/[0.07]"
              style={{ bottom: `${(t / top) * 100}%` }}
            />
          ))}

          <div className="absolute inset-0 flex items-end">
            {data.map((d, i) => {
              const visible = d.segments.filter((s) => s.value > 0);
              return (
                <button
                  key={d.key}
                  type="button"
                  aria-label={`${d.title} : ${format(totals[i])}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => {
                    setActive(i);
                    onSelect?.(d.key);
                  }}
                  className={`relative h-full flex-1 min-w-0 flex flex-col justify-end items-center ${
                    active === i ? "bg-black/[0.04]" : ""
                  }`}
                >
                  <span
                    className="w-[62%] max-w-[28px] flex flex-col-reverse gap-[2px]"
                    style={{ height: `${(totals[i] / top) * 100}%` }}
                  >
                    {visible.map((s, j) => (
                      <span
                        key={s.key}
                        className={j === visible.length - 1 ? "rounded-t-[4px]" : ""}
                        style={{ flexGrow: s.value, flexBasis: 0, background: s.color, minHeight: 2 }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          {shown && (
            <div
              className="pointer-events-none absolute bottom-full mb-1 z-10 whitespace-nowrap rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow-lg"
              style={{
                left: `${((active + 0.5) / data.length) * 100}%`,
                /* La bulle glisse pour rester dans le graphique aux deux extrémités */
                transform: `translateX(-${((active + 0.5) / data.length) * 100}%)`,
              }}
            >
              <p className="font-semibold text-[#0a0a0a] capitalize">{shown.title}</p>
              <p className="tabular-nums text-[#0a0a0a]">{format(totals[active])}</p>
              {shown.segments.length > 1 &&
                shown.segments.map((s) => (
                  <p key={s.key} className="flex items-center gap-1.5 text-neutral-600">
                    <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
                    {s.name} : <span className="tabular-nums">{format(s.value)}</span>
                  </p>
                ))}
              {shown.note && <p className="text-neutral-500">{shown.note}</p>}
            </div>
          )}
        </div>

        <div className="mt-1 flex">
          {/* Un libellé sur deux (en partant du dernier) pour qu'ils ne se chevauchent pas */}
          {data.map((d, i) => (
            <span
              key={d.key}
              className="flex flex-1 min-w-0 justify-center whitespace-nowrap text-[10px] capitalize text-neutral-500"
            >
              {(data.length - 1 - i) % 2 === 0 ? d.label : "\u00a0"}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
