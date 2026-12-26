/**
 * Page Admin Finance — /admin/finance (administrateurs seulement)
 *
 *  - Vue d'ensemble : ventes, encaissements, argent envoyé, paiements, mois par mois
 *  - Paiements reçus : chaque commande et l'état de son paiement, avec « Rembourser »
 *  - Envois & remboursements : AdminTransfers (Wave Payout / Orange Money Cash In)
 */

import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Banknote, RotateCcw, Send, Truck, Wallet, XCircle, AlertTriangle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import AdminTransfers from "./AdminTransfers";
import { MethodBreakdown, MonthlyTable, SalesChart } from "../../components/dashboard/FinanceBlocks";
import {
  MethodFilter, PeriodPicker, StatsPlaceholder, currentMonthPeriod, monthPeriod, useSalesStats,
} from "../../components/dashboard/Filters";
import { money, number } from "../../components/dashboard/format";
import { OrdersPanel } from "../../components/dashboard/SalesDetail";
import { Tile } from "../../components/dashboard/ui";

const TABS = [
  { key: "overview", label: "Vue d'ensemble", icon: Banknote },
  { key: "payments", label: "Paiements reçus", icon: Wallet },
  { key: "envois", label: "Envois & remboursements", icon: Send },
];

export default function AdminFinance() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview";
  const [method, setMethod] = useState("");
  const [period, setPeriod] = useState(currentMonthPeriod);
  const [prefill, setPrefill] = useState(null);
  const { data, loading, error, retry } = useSalesStats(period, method);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  function openTab(key) {
    /* Un remboursement a pu changer le statut d'une commande */
    if (tab === "envois" && key !== "envois") retry();
    setParams(key === "overview" ? {} : { tab: key });
  }

  function refund(order) {
    setPrefill({
      provider: order.method === "orange_money" ? "orange_money" : "wave",
      phone: order.customerPhone,
      amount: order.total,
      name: order.customer,
      reason: `Remboursement ${order.reference}`,
      orderId: order.id,
    });
    openTab("envois");
  }

  const selectMonth = (month) => setPeriod(monthPeriod(month));

  let content;
  if (tab === "envois") {
    content = (
      <div className="rounded-2xl border border-[#eadfc8] bg-white p-4 md:p-6">
        <AdminTransfers key={prefill?.orderId ?? "libre"} embedded prefill={prefill} />
      </div>
    );
  } else if (!data) {
    content = <StatsPlaceholder error={error} retry={retry} />;
  } else {
    const { period: stats, monthly, filters, currentMonth, allTime, outflows } = data;
    content = (
      <>
        <MethodFilter method={method} onChange={setMethod} />
        <PeriodPicker title="Période" period={period} onChange={setPeriod} filters={filters} months={monthly} />
        {error && <p className="text-sm text-red-600">Mise à jour impossible : {error}. Les chiffres affichés sont les précédents.</p>}

        <div className={`space-y-4 transition-opacity ${loading ? "opacity-50" : ""}`}>
          {tab === "overview" ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile tone="green" icon={Banknote} label="Ventes encaissées" value={stats.sales} unit="FCFA">
                  {number(stats.orders)} commande(s), livraison comprise
                </Tile>
                <Tile tone="indigo" icon={Truck} label="Frais de livraison" value={stats.deliveryFees} unit="FCFA">
                  inclus dans les ventes
                </Tile>
                <Tile tone="red" icon={AlertTriangle} label="Paiements non aboutis" value={stats.unpaid.amount} unit="FCFA">
                  {number(stats.unpaid.count)} commande(s), non comptées
                </Tile>
                <Tile tone="slate" icon={XCircle} label="Annulées" value={stats.cancelled.amount} unit="FCFA">
                  {number(stats.cancelled.count)} commande(s)
                </Tile>
                <Tile tone="pink" icon={RotateCcw} label="Commandes remboursées" value={stats.refunded.amount} unit="FCFA">
                  {number(stats.refunded.count)} commande(s)
                </Tile>
                {outflows && (
                  <Tile tone="violet" icon={Send} label="Argent envoyé" value={outflows.amount} unit="FCFA">
                    {number(outflows.count)} envoi(s) réussi(s), frais {money(outflows.fees)}
                    {outflows.uncertain > 0 && ` · ${number(outflows.uncertain)} à vérifier`}
                  </Tile>
                )}
              </div>
              <MethodBreakdown
                lines={stats.byMethod}
                other={stats.otherSales}
                selected={method}
                onSelect={setMethod}
                hint="Touchez un moyen de paiement pour filtrer"
              />
              <SalesChart monthly={monthly} method={filters.method} onSelect={selectMonth} />
              <MonthlyTable monthly={monthly} currentMonth={currentMonth} since={allTime.since} onSelect={selectMonth} />
            </>
          ) : (
            <OrdersPanel orders={stats.orderList} title="Paiements reçus, commande par commande" onRefund={refund} />
          )}
        </div>
      </>
    );
  }

  return (
    <div className="-m-3 min-h-full bg-[#F8F3E9] p-3 md:-m-4 md:p-4 lg:-m-8 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl border border-[#eadfc8] bg-white p-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                if (t.key === "envois") setPrefill(null);
                openTab(t.key);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center text-[11px] font-bold leading-tight md:flex-row md:gap-2 md:text-sm ${
                tab === t.key ? "bg-[#4A2208] text-white" : "text-[#4A2208] hover:bg-[#f4ecda]"
              }`}
            >
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </div>
        {content}
      </div>
    </div>
  );
}
