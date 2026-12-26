/** Blocs chiffrés : répartition par paiement, évolution des ventes, tableau mois par mois. */

import { Smartphone, Wallet } from "lucide-react";
import BarChart from "./BarChart";
import { change } from "./Filters";
import { METHODS, METHOD_KEYS, OTHER_METHOD, money, monthName, monthShort, number } from "./format";
import { Donut, Panel } from "./ui";

const METHOD_ICONS = { wave: Smartphone, orange_money: Wallet };

/** Graphe circulaire + une carte par moyen de paiement. `onSelect` rend les cartes cliquables. */
export function MethodBreakdown({ lines, other = 0, selected, onSelect, title = "Ventes par moyen de paiement", hint, action }) {
  const total = lines.reduce((n, l) => n + l.amount, 0);
  const Card = onSelect ? "button" : "div";

  return (
    <Panel title={title} hint={hint} action={action}>
      <div className="flex flex-col items-center gap-4 lg:flex-row">
        <Donut title={title} parts={lines.map((l) => ({ key: l.method, value: l.amount, color: METHODS[l.method].color }))}>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Total</span>
          <span className="text-lg font-bold text-[#2A1305]">{number(total)}</span>
          <span className="text-[10px] text-neutral-500">FCFA</span>
        </Donut>
        <div className="grid w-full flex-1 gap-3 md:grid-cols-2">
          {lines.map((line) => {
            const info = METHODS[line.method];
            const Icon = METHOD_ICONS[line.method];
            return (
              <Card
                key={line.method}
                {...(onSelect && {
                  type: "button",
                  onClick: () => onSelect(selected === line.method ? "" : line.method),
                  "aria-pressed": selected === line.method,
                })}
                className={`flex flex-col justify-start rounded-2xl border-2 p-3 text-left ${
                  selected && selected !== line.method ? "opacity-50" : ""
                }`}
                style={{
                  background: `${info.color}14`,
                  borderColor: selected === line.method ? info.color : `${info.color}4d`,
                }}
              >
                <span className="flex items-center gap-2 text-xs font-bold text-[#1c1208]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl text-white" style={{ background: info.color }}>
                    <Icon size={16} />
                  </span>
                  {info.label}
                </span>
                <span className="mt-2 text-lg font-bold text-[#1c1208] tabular-nums">{money(line.amount)}</span>
                <span className="text-[11px] font-semibold text-neutral-700">
                  {Math.round(line.share * 100)} % · {number(line.orders)} vente(s)
                </span>
                {line.manual.count > 0 && (
                  <span className="mt-1 text-[11px] text-amber-800">
                    dont {number(line.manual.count)} validée(s) à la main, sans confirmation automatique ({money(line.manual.amount)})
                  </span>
                )}
                {line.unpaid.count > 0 && (
                  <span className="mt-1 text-[11px] text-red-700">
                    {number(line.unpaid.count)} paiement(s) non abouti(s), non compté(s) ({money(line.unpaid.amount)})
                  </span>
                )}
              </Card>
            );
          })}
        </div>
      </div>
      {other > 0 && (
        <p className="mt-3 text-[11px] text-neutral-500">
          Le total des ventes comprend aussi {money(other)} d'anciennes commandes réglées hors Wave et Orange Money.
        </p>
      )}
    </Panel>
  );
}

export function SalesChart({ monthly, method, onSelect }) {
  const shown = method ? [method] : [...METHOD_KEYS];
  if (!method && monthly.some((m) => m.byMethod.other > 0)) shown.push("other");
  const info = (key) => METHODS[key] || OTHER_METHOD;
  return (
    <Panel
      title="Ventes par mois (FCFA)"
      hint={onSelect ? "Touchez un mois pour voir son détail" : "12 derniers mois"}
      action={
        shown.length > 1 && (
          <div className="flex flex-wrap gap-3 text-[11px] text-neutral-600">
            {shown.map((key) => (
              <span key={key} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm" style={{ background: info(key).color }} />
                {info(key).label}
              </span>
            ))}
          </div>
        )
      }
    >
      <BarChart
        format={money}
        onSelect={onSelect}
        data={monthly.map((m) => ({
          key: m.month,
          label: monthShort(m.month),
          title: monthName(m.month),
          segments: shown.map((key) => ({
            key,
            name: info(key).label,
            color: info(key).color,
            value: m.byMethod[key],
          })),
        }))}
      />
    </Panel>
  );
}

export function ClientsChart({ monthly, onSelect }) {
  return (
    <Panel title="Clients par mois" hint="Clients différents ayant acheté dans le mois">
      <BarChart
        format={(n) => `${number(n)} client(s)`}
        onSelect={onSelect}
        data={monthly.map((m) => ({
          key: m.month,
          label: monthShort(m.month),
          title: monthName(m.month),
          note: `dont ${number(m.newClients)} nouveau(x)`,
          segments: [{ key: "clients", name: "Clients", color: "#6d4ee0", value: m.clients }],
        }))}
      />
    </Panel>
  );
}

/** Évolution d'un mois à l'autre. Le mois en cours est comparé au précédent à la même date. */
export function MonthlyTable({ monthly, currentMonth, since, onSelect }) {
  /* Les mois d'avant la première commande n'apportent rien au tableau */
  const history = monthly.filter((m) => since && m.month >= since.slice(0, 7));

  return (
    <Panel title="Mois par mois" hint="Évolution des ventes par rapport au mois précédent">
      {history.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-400">Aucune commande pour le moment</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs md:text-sm">
            <thead>
              <tr className="text-right text-[10px] uppercase tracking-wider text-neutral-500">
                <th className="pb-2 text-left font-semibold">Mois</th>
                <th className="pb-2 pl-2 font-semibold">Ventes (FCFA)</th>
                <th className="pb-2 pl-2 font-semibold">Évol.</th>
                <th className="pb-2 pl-2 font-semibold">Cmd.</th>
                <th className="pb-2 pl-2 font-semibold">Clients</th>
                <th className="hidden pb-2 pl-2 font-semibold md:table-cell">Nouveaux</th>
                <th className="hidden pb-2 pl-2 font-semibold md:table-cell">Articles</th>
              </tr>
            </thead>
            <tbody>
              {[...history].reverse().map((m) => {
                const current = m.month === currentMonth.month;
                const before = current ? currentMonth.previousSamePeriod : monthly[monthly.indexOf(m) - 1];
                const delta = before ? change(m.sales, before.sales) : null;
                return (
                  <tr key={m.month} className={`border-t border-[#f0e8d6] text-right tabular-nums ${current ? "bg-amber-50" : ""}`}>
                    <td className="py-2 text-left">
                      <button
                        type="button"
                        onClick={() => onSelect(m.month)}
                        className="capitalize text-[#8B6914] underline-offset-2 hover:underline"
                      >
                        {monthShort(m.month)} {m.month.slice(0, 4)}
                      </button>
                      {current && <span className="block text-[10px] text-neutral-400">en cours, à date égale</span>}
                    </td>
                    <td className="py-2 pl-2 font-semibold whitespace-nowrap">{number(m.sales)}</td>
                    <td className="py-2 pl-2 whitespace-nowrap">
                      {delta == null ? (
                        <span className="text-neutral-400">—</span>
                      ) : (
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-semibold ${
                            delta < 0 ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {delta > 0 ? "+" : ""}
                          {number(delta)} %
                        </span>
                      )}
                    </td>
                    <td className="py-2 pl-2">{number(m.orders)}</td>
                    <td className="py-2 pl-2">{number(m.clients)}</td>
                    <td className="hidden py-2 pl-2 md:table-cell">{number(m.newClients)}</td>
                    <td className="hidden py-2 pl-2 md:table-cell">{number(m.itemsSold)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
