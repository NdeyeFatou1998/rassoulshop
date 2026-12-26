/** Blocs visuels du tableau de bord : cartes colorées, titres, graphe circulaire. */

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { number } from "./format";

/* Fond teinté + pastille d'icône pleine, une teinte par indicateur */
const TONES = {
  gold: { card: "bg-amber-50 border-amber-200", icon: "bg-[#B5811E]", label: "text-[#7a5510]" },
  violet: { card: "bg-violet-50 border-violet-200", icon: "bg-violet-600", label: "text-violet-800" },
  pink: { card: "bg-pink-50 border-pink-200", icon: "bg-pink-600", label: "text-pink-800" },
  indigo: { card: "bg-indigo-50 border-indigo-200", icon: "bg-indigo-600", label: "text-indigo-800" },
  green: { card: "bg-emerald-50 border-emerald-200", icon: "bg-emerald-600", label: "text-emerald-800" },
  orange: { card: "bg-orange-50 border-orange-200", icon: "bg-orange-500", label: "text-orange-800" },
  red: { card: "bg-red-50 border-red-200", icon: "bg-red-600", label: "text-red-800" },
  slate: { card: "bg-slate-50 border-slate-200", icon: "bg-slate-500", label: "text-slate-700" },
};

export function Tile({ tone, icon: Icon, label, value, unit, children }) {
  const t = TONES[tone];
  return (
    <div className={`min-w-0 rounded-2xl border p-3 md:p-4 ${t.card}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`text-[10px] font-bold uppercase tracking-wider ${t.label}`}>{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${t.icon}`}>
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1 text-lg font-bold text-[#1c1208] md:text-2xl">
        <span className="whitespace-nowrap">{number(value)}</span>
        {unit && <span className="text-xs font-semibold text-neutral-500">{unit}</span>}
      </p>
      {children && <p className="mt-1 text-[11px] leading-snug text-neutral-600">{children}</p>}
    </div>
  );
}

/* Cartes pleines pour les chiffres du mois (texte blanc sur fond soutenu) */
const SOLIDS = {
  violet: "linear-gradient(135deg, #4c2fb8, #6d4ee0)",
  pink: "linear-gradient(135deg, #972256, #c23a70)",
  green: "linear-gradient(135deg, #065f46, #0b7d58)",
  gold: "linear-gradient(135deg, #6f4a0a, #96690f)",
};

export function SolidTile({ tone, icon: Icon, label, value, unit, children }) {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-2xl p-3 text-white shadow-md md:p-4" style={{ background: SOLIDS[tone] }}>
      <Icon size={76} strokeWidth={1.5} className="pointer-events-none absolute -bottom-3 -right-3 opacity-[0.17]" />
      <p className="text-[10px] font-bold uppercase tracking-wider text-white/85">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1 text-2xl font-bold md:text-3xl">
        <span className="whitespace-nowrap">{number(value)}</span>
        {unit && <span className="text-xs font-semibold text-white/80">{unit}</span>}
      </p>
      {children && <div className="relative mt-1 text-[11px] leading-snug text-white/90">{children}</div>}
    </div>
  );
}

/** Variation en pastille verte ou rouge. `value` null : rien à comparer. */
export function Delta({ value, suffix, dark }) {
  const note = dark ? "text-white/75" : "text-neutral-500";
  if (value == null) return <span className={note}>Rien à comparer {suffix}</span>;
  const down = value < 0;
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold ${
          down ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"
        }`}
      >
        <Icon size={12} />
        {value > 0 ? "+" : ""}
        {number(value)} %
      </span>
      {suffix && <span className={note}>{suffix}</span>}
    </span>
  );
}

export function SectionTitle({ icon: Icon, title, children }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
        style={{ background: "linear-gradient(135deg, #D7A12B, #8a5a10)" }}
      >
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-bold text-[#2A1305]">{title}</h2>
        {children && <p className="text-xs text-neutral-600">{children}</p>}
      </div>
    </div>
  );
}

export function Panel({ title, hint, action, children }) {
  return (
    <section className="min-w-0 rounded-2xl border border-[#eadfc8] bg-white p-4 shadow-[0_6px_24px_-14px_rgba(74,34,8,0.35)] md:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#2A1305]">{title}</h3>
          {hint && <p className="text-xs text-neutral-500">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Courbe dorée des ventes mensuelles, affichée sur le bandeau du mois */
export function Sparkline({ values }) {
  const max = Math.max(...values, 1);
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${38 - (v / max) * 34}`);
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-14 w-full" aria-hidden="true">
      <defs>
        <linearGradient id="dash-spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F3CF5C" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#F3CF5C" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,40 ${points.join(" ")} 100,40`} fill="url(#dash-spark)" />
      <polyline points={points.join(" ")} fill="none" stroke="#F3CF5C" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Graphe circulaire : `parts` = [{ key, value, color }] */
export function Donut({ parts, title, children }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  const radius = 42;
  const around = 2 * Math.PI * radius;
  const visible = parts.filter((p) => p.value > 0);
  const gap = visible.length > 1 ? 1.5 : 0;
  let start = 0;

  return (
    <div className="relative mx-auto h-48 w-48 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={title}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#f1ebdd" strokeWidth="13" />
        {visible.map((p) => {
          const length = (p.value / total) * around;
          const offset = start;
          start += length;
          return (
            <circle
              key={p.key}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={p.color}
              strokeWidth="13"
              strokeDasharray={`${Math.max(length - gap, 0.5)} ${around}`}
              strokeDashoffset={-offset}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
