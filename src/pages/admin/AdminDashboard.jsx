/**
 * Page Dashboard Admin — /admin/dashboard
 *
 * Vue d'ensemble de la boutique : quelques chiffres de finance, les commandes et les produits.
 * Tout le détail financier est dans l'onglet Finance (AdminFinance).
 * Les règles de calcul sont dans le backend : src/utils/salesStats.js
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, CheckCircle2, Clock, LineChart, Package, PackageX, Receipt,
  RotateCcw, ShoppingBag, ShoppingCart, Truck, Users, Wallet, XCircle, ThumbsUp,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { fetchDashboardStats } from "../../services/adminApi";
import { ClientsChart, MethodBreakdown, SalesChart } from "../../components/dashboard/FinanceBlocks";
import {
  PeriodPicker, StatsPlaceholder, change, currentMonthPeriod, monthPeriod, useSalesStats,
} from "../../components/dashboard/Filters";
import { money, monthName, number, shortDate } from "../../components/dashboard/format";
import { ProductsPanel } from "../../components/dashboard/SalesDetail";
import { Delta, SectionTitle, SolidTile, Sparkline, Tile } from "../../components/dashboard/ui";

const STATUS_TILES = [
  { status: "pending", label: "En attente", tone: "orange", icon: Clock },
  { status: "confirmed", label: "Confirmées", tone: "indigo", icon: ThumbsUp },
  { status: "shipped", label: "Expédiées", tone: "violet", icon: Truck },
  { status: "delivered", label: "Livrées", tone: "green", icon: CheckCircle2 },
  { status: "cancelled", label: "Annulées", tone: "red", icon: XCircle },
  { status: "refunded", label: "Remboursées", tone: "slate", icon: RotateCcw },
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState(currentMonthPeriod);
  const [shop, setShop] = useState(null);
  const { data, loading, error, retry } = useSalesStats(period);

  useEffect(() => {
    fetchDashboardStats().then(setShop).catch(() => setShop(null));
  }, []);

  if (!data) return <StatsPlaceholder error={error} retry={retry} />;

  const { currentMonth: month, allTime, period: stats, monthly, filters } = data;
  const previous = month.previousSamePeriod;
  const selectMonth = (key) => setPeriod(monthPeriod(key));
  const financeLink = user?.role === "admin" && (
    <Link to="/admin/finance" className="text-xs font-bold text-[#8B6914]">
      Voir toute la finance →
    </Link>
  );

  return (
    <div className="-m-3 min-h-full bg-[#F8F3E9] p-3 md:-m-4 md:p-4 lg:-m-8 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-7">
        {error && <p className="text-sm text-red-600">Mise à jour impossible : {error}. Les chiffres affichés sont les précédents.</p>}

        {/* ---- Mois en cours et total ---- */}
        <section>
          <div
            className="grid gap-5 rounded-3xl p-5 text-white shadow-lg md:grid-cols-[1.4fr_1fr] md:p-7"
            style={{ background: "linear-gradient(135deg, #2A1305 0%, #4A2208 55%, #7a3b12 100%)" }}
          >
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-[#F3CF5C]">
                Ventes de {monthName(month.month)}
              </p>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                <span className="whitespace-nowrap text-4xl font-bold md:text-5xl">{number(month.sales)}</span>
                <span className="text-base font-semibold text-[#F3CF5C]">FCFA</span>
              </p>
              <p className="mt-2 text-xs">
                <Delta dark value={change(month.sales, previous.sales)} suffix={`vs 1er – ${shortDate(previous.to)}`} />
              </p>
              <div className="mt-3">
                <Sparkline values={monthly.map((m) => m.sales)} />
                <p className="text-[10px] uppercase tracking-wider text-white/60">12 derniers mois</p>
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-[#F3CF5C]/30 bg-white/10 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F3CF5C]">
                Total depuis {allTime.since ? `le ${shortDate(allTime.since)}` : "le début"}
              </p>
              <p className="mt-1 text-2xl font-bold xl:text-3xl">{money(allTime.sales)}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  ["Commandes", allTime.orders],
                  ["Clients", allTime.clients],
                  ["Articles", allTime.itemsSold],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-black/25 py-2">
                    <dt className="text-[10px] text-white/70">{label}</dt>
                    <dd className="text-base font-bold">{number(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SolidTile tone="violet" icon={ShoppingBag} label="Commandes du mois" value={month.orders}>
              <Delta dark value={change(month.orders, previous.orders)} />
            </SolidTile>
            <SolidTile tone="pink" icon={Users} label="Clients du mois" value={month.clients}>
              dont {number(month.newClients)} nouveau(x)
            </SolidTile>
            <SolidTile tone="green" icon={Package} label="Articles vendus" value={month.itemsSold}>
              ce mois-ci
            </SolidTile>
            <SolidTile tone="gold" icon={Receipt} label="Panier moyen" value={month.averageBasket} unit="FCFA">
              par commande
            </SolidTile>
          </div>
        </section>

        <PeriodPicker title="Période affichée" period={period} onChange={setPeriod} filters={filters} months={monthly} />

        <div className={`space-y-7 transition-opacity ${loading ? "opacity-50" : ""}`}>
          {/* ---- Finance, en résumé ---- */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionTitle icon={Wallet} title="Finance">L'essentiel de la période</SectionTitle>
              {financeLink}
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Tile tone="green" icon={Wallet} label="Ventes encaissées" value={stats.sales} unit="FCFA">
                livraison comprise
              </Tile>
              <Tile tone="indigo" icon={Receipt} label="Panier moyen" value={stats.averageBasket} unit="FCFA" />
              <Tile tone="red" icon={AlertTriangle} label="Non aboutis" value={stats.unpaid.amount} unit="FCFA">
                {number(stats.unpaid.count)} paiement(s), non comptés
              </Tile>
            </div>
            <MethodBreakdown lines={stats.byMethod} other={stats.otherSales} />
          </section>

          {/* ---- Commandes ---- */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionTitle icon={ShoppingCart} title="Commandes">
                {number(stats.orderList.length)} commande(s) passée(s) sur la période
              </SectionTitle>
              <Link to="/admin/orders" className="mb-3 text-xs font-bold text-[#8B6914]">
                Gérer les commandes →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              {STATUS_TILES.map((t) => (
                <Tile
                  key={t.status}
                  tone={t.tone}
                  icon={t.icon}
                  label={t.label}
                  value={stats.orderList.filter((o) => o.status === t.status).length}
                />
              ))}
            </div>
          </section>

          {/* ---- Produits ---- */}
          <section className="space-y-3">
            <SectionTitle icon={Package} title="Produits">Ventes de la période et état du stock</SectionTitle>
            {shop && (
              <div className="grid grid-cols-3 gap-3">
                <Tile tone="indigo" icon={Package} label="En ligne" value={shop.totalProducts} />
                <Tile tone="gold" icon={AlertTriangle} label="Stock bas" value={shop.lowStock} />
                <Tile tone="red" icon={PackageX} label="Ruptures" value={shop.outOfStock} />
              </div>
            )}
            <ProductsPanel products={stats.products} />
          </section>
        </div>

        {/* ---- Évolution ---- */}
        <section>
          <SectionTitle icon={LineChart} title="Évolution sur 12 mois">Ventes et clients, mois après mois</SectionTitle>
          <div className="grid gap-3 lg:grid-cols-2">
            <SalesChart monthly={monthly} onSelect={selectMonth} />
            <ClientsChart monthly={monthly} onSelect={selectMonth} />
          </div>
        </section>
      </div>
    </div>
  );
}
