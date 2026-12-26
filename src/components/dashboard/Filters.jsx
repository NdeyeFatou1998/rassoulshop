/** Filtres (moyen de paiement, période) et chargement des statistiques, communs au Dashboard et à la Finance. */

import { useEffect, useState } from "react";
import { CalendarDays, CreditCard } from "lucide-react";
import { fetchSalesDashboard } from "../../services/adminApi";
import { METHODS, METHOD_KEYS, addDays, monthBounds, monthName, periodLabel, todayIso } from "./format";
import { SectionTitle } from "./ui";

export function presets(today = todayIso()) {
  const month = today.slice(0, 7);
  const lastMonth = addDays(`${month}-01`, -1).slice(0, 7);
  return [
    { key: "today", label: "Aujourd'hui", from: today, to: today },
    { key: "yesterday", label: "Hier", from: addDays(today, -1), to: addDays(today, -1) },
    { key: "7d", label: "7 jours", from: addDays(today, -6), to: today },
    { key: "month", label: "Ce mois-ci", from: `${month}-01`, to: today },
    { key: "lastMonth", label: "Mois dernier", ...monthBounds(lastMonth) },
    { key: "year", label: "Cette année", from: `${today.slice(0, 4)}-01-01`, to: today },
    { key: "all", label: "Tout", from: "", to: "", range: "all" },
  ];
}

export const currentMonthPeriod = () => presets().find((p) => p.key === "month");
export const monthPeriod = (month) => ({ key: "monthPick", ...monthBounds(month) });

/** Variation en %, ou null quand il n'y a rien à comparer */
export const change = (current, previous) => (previous ? Math.round(((current - previous) / previous) * 100) : null);

export function useSalesStats(period, method = "") {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    /* Une réponse arrivée après un changement de filtre est ignorée */
    let stale = false;
    setLoading(true);
    fetchSalesDashboard({ from: period.from, to: period.to, range: period.range, method })
      .then((result) => {
        if (stale) return;
        setData(result);
        setError("");
      })
      .catch((err) => !stale && setError(err.message))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [method, period.from, period.to, period.range, attempt]);

  return { data, loading, error, retry: () => setAttempt((n) => n + 1) };
}

/** Écran de chargement ou d'erreur tant qu'aucun chiffre n'est arrivé */
export function StatsPlaceholder({ error, retry }) {
  if (error) {
    return (
      <div className="admin-card p-6 text-center">
        <p className="text-sm text-red-600">Statistiques indisponibles : {error}</p>
        <button type="button" onClick={retry} className="admin-btn-secondary mt-3 rounded-lg px-4 py-2 text-sm">
          Réessayer
        </button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="admin-card h-28 animate-pulse" />
      ))}
    </div>
  );
}

export const Chip = ({ active, onClick, color, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
      active ? "bg-[#4A2208] text-white shadow" : "bg-[#f4ecda] text-[#4A2208] hover:bg-[#ecdfc0]"
    }`}
  >
    {color && <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: color }} />}
    {children}
  </button>
);

export function MethodFilter({ method, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#eadfc8] bg-white p-3">
      <CreditCard size={16} className="text-[#B5811E]" />
      <span className="mr-1 text-xs font-bold text-[#2A1305]">Paiement</span>
      <Chip active={!method} onClick={() => onChange("")}>Tous</Chip>
      {METHOD_KEYS.map((key) => (
        <Chip key={key} active={method === key} onClick={() => onChange(key)} color={METHODS[key].color}>
          {METHODS[key].label}
        </Chip>
      ))}
    </div>
  );
}

export function PeriodPicker({ title, period, onChange, filters, months }) {
  const today = todayIso();
  const setDates = (from, to) => onChange({ key: "custom", from, to });
  const input = "admin-input !px-2 !py-2 text-sm";
  const label = "min-w-0 text-[11px] text-neutral-500";

  return (
    <div className="rounded-2xl border-2 border-[#D7A12B]/50 bg-white p-3 md:p-4">
      <SectionTitle icon={CalendarDays} title={title}>
        {periodLabel(filters.from, filters.to)}
      </SectionTitle>
      <div className="flex flex-wrap gap-1.5">
        {presets(today).map((p) => (
          <Chip key={p.key} active={period.key === p.key} onClick={() => onChange(p)}>
            {p.label}
          </Chip>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <label className={label}>
          Un jour précis
          <input
            type="date"
            max={today}
            value={period.from && period.from === period.to ? period.from : ""}
            onChange={(e) => e.target.value && setDates(e.target.value, e.target.value)}
            className={input}
          />
        </label>
        <label className={label}>
          Un mois précis
          <select
            value={period.key === "monthPick" ? period.from.slice(0, 7) : ""}
            onChange={(e) => e.target.value && onChange(monthPeriod(e.target.value))}
            className={`${input} capitalize`}
          >
            <option value="">Choisir…</option>
            {[...months].reverse().map((m) => (
              <option key={m.month} value={m.month}>{monthName(m.month)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          Du
          <input
            type="date"
            max={today}
            value={period.from}
            onChange={(e) =>
              setDates(e.target.value, period.to && period.to >= e.target.value ? period.to : e.target.value)
            }
            className={input}
          />
        </label>
        <label className={label}>
          Au
          <input
            type="date"
            max={today}
            value={period.to}
            onChange={(e) =>
              setDates(period.from && period.from <= e.target.value ? period.from : e.target.value, e.target.value)
            }
            className={input}
          />
        </label>
      </div>
    </div>
  );
}
