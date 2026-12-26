/** Détail d'une période : produits vendus et commandes, ligne par ligne. */

import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Search, Undo2 } from "lucide-react";
import { METHODS, ORDER_STATUS, OTHER_METHOD, money, number, shortDate } from "./format";
import { Panel } from "./ui";

/* Or, argent, bronze pour les trois meilleures ventes */
const RANKS = ["bg-[#D7A12B] text-white", "bg-slate-400 text-white", "bg-[#a0622d] text-white"];

const initials = (name) => name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

const PAGE = 15;

const Empty = ({ children }) => <p className="py-8 text-center text-sm text-neutral-400">{children}</p>;

const MoreButton = ({ onClick, left }) => (
  <button type="button" onClick={onClick} className="admin-btn-secondary mt-3 w-full rounded-lg py-2 text-xs font-medium">
    Afficher plus ({number(left)} restants)
  </button>
);

export function ProductsPanel({ products }) {
  const [limit, setLimit] = useState(10);
  const best = products[0]?.quantity || 1;

  return (
    <Panel title="Produits vendus" hint={`${number(products.length)} produit(s) différent(s), du plus vendu au moins vendu`}>
      {products.length === 0 ? (
        <Empty>Aucun produit vendu sur cette période</Empty>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-neutral-500">
              <th className="pb-2 font-semibold">Produit</th>
              <th className="pb-2 pl-2 text-right font-semibold">Qté</th>
              <th className="pb-2 pl-3 text-right font-semibold">Montant</th>
            </tr>
          </thead>
          <tbody>
            {products.slice(0, limit).map((p, rank) => (
              <tr key={p.title} className="border-t border-[#f0e8d6] align-top">
                <td className="py-2 w-full">
                  <div className="flex gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        RANKS[rank] || "bg-[#f4ecda] text-[#7a5510]"
                      }`}
                    >
                      {rank + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#1c1208] break-words">{p.title}</p>
                      <div className="mt-1 h-2 rounded-full bg-[#f4ecda]">
                        <div
                          className="h-2 rounded-full bg-gradient-to-r from-[#8a5a10] to-[#E8B945]"
                          style={{ width: `${(p.quantity / best) * 100}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] text-neutral-500">dans {number(p.orders)} commande(s)</p>
                    </div>
                  </div>
                </td>
                <td className="py-2 pl-2 text-right font-semibold tabular-nums">{number(p.quantity)}</td>
                <td className="py-2 pl-3 text-right tabular-nums whitespace-nowrap">{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {products.length > limit && <MoreButton onClick={() => setLimit(limit + 20)} left={products.length - limit} />}
    </Panel>
  );
}

const CATEGORIES = [
  { key: "", label: "Toutes" },
  { key: "sale", label: "Ventes" },
  { key: "unpaid", label: "Non abouties" },
  { key: "cancelled", label: "Annulées" },
  { key: "refunded", label: "Remboursées" },
];

function paymentState(order) {
  if (order.category === "unpaid") {
    return { label: order.paymentStatus === "failed" ? "Paiement échoué" : "Paiement non reçu", cls: "text-red-600" };
  }
  if (order.category !== "sale") return { label: "Non comptée", cls: "text-neutral-400" };
  if (order.manual) return { label: "Validée par l'équipe", cls: "text-amber-700" };
  return { label: "Payée", cls: "text-emerald-700" };
}

function OrderRow({ order, onRefund }) {
  const [open, setOpen] = useState(false);
  const status = ORDER_STATUS[order.status] || ORDER_STATUS.pending;
  const method = METHODS[order.method] || OTHER_METHOD;
  const payment = paymentState(order);
  const counted = order.category === "sale";
  /* Même règle que le serveur : argent reçu (même si la commande est annulée), pas déjà rendu */
  const refundable = order.status !== "refunded" && (order.paymentStatus === "paid" || order.status === "delivered");

  return (
    <li className="border-t border-[#f0e8d6]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 py-3 text-left hover:bg-[#fbf7ec]"
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#1c1208]"
          style={{ background: `${method.color}26`, boxShadow: `inset 0 0 0 2px ${method.color}` }}
          aria-hidden="true"
        >
          {initials(order.customer)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[#0a0a0a]">
            <span className="mr-2 font-mono text-xs text-[#8B6914]">{order.reference}</span>
            {order.customer}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {shortDate(order.createdAt)} à {order.createdAt.slice(11)} · {number(order.itemsCount)} article(s)
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-[#1c1208]"
              style={{ background: `${method.color}1f` }}
            >
              <span className="h-2 w-2 rounded-sm" style={{ background: method.color }} />
              {method.label}
            </span>
            <span className={payment.cls}>{payment.label}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] ${status.cls}`}>{status.label}</span>
          </p>
        </div>
        <span
          className={`whitespace-nowrap text-sm font-semibold tabular-nums ${
            counted ? "text-[#0a0a0a]" : "text-neutral-400 line-through"
          }`}
        >
          {money(order.total)}
        </span>
        <ChevronDown size={16} className={`mt-0.5 shrink-0 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mb-3 rounded-lg border border-[#eadfc8] bg-[#fbf7ec] p-3 text-xs text-neutral-700">
          <p className="mb-2">
            Téléphone : {order.customerPhone}
            {order.location ? ` · Livraison : ${order.location}` : ""}
          </p>
          <ul className="space-y-1">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">
                  {item.quantity} × {item.title}
                  {item.personalization && <span className="block text-neutral-500">Personnalisation : {item.personalization}</span>}
                  {item.boxOptions && <span className="block text-neutral-500">{item.boxOptions}</span>}
                </span>
                <span className="whitespace-nowrap tabular-nums">{money(item.quantity * item.unitPrice)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t border-black/[0.08] pt-1">
              <span>Livraison</span>
              <span className="tabular-nums">{money(order.deliveryPrice)}</span>
            </li>
          </ul>
          {/* Seul un argent déjà reçu peut être remboursé */}
          {onRefund && refundable && (
            <button
              type="button"
              onClick={() => onRefund(order)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Undo2 size={13} /> Rembourser cette commande
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export function OrdersPanel({ orders, title = "Détail des commandes", onRefund }) {
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const q = query.trim().toLowerCase();
  const visible = orders.filter(
    (o) =>
      (!category || o.category === category) &&
      (!q ||
        [o.reference, o.customer, o.customerPhone, ...o.items.map((i) => i.title)]
          .join(" ")
          .toLowerCase()
          .includes(q))
  );

  return (
    <Panel
      title={title}
      hint={onRefund ? "Touchez une ligne pour voir ses articles ou la rembourser" : "Touchez une commande pour voir ses articles"}
      action={
        <Link to="/admin/orders" className="text-xs font-medium text-[#8B6914]">
          Gérer les commandes →
        </Link>
      }
    >
      <div className="mb-2 flex flex-col gap-2 md:flex-row md:items-center">
        <div className="relative md:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Client, téléphone, référence, produit"
            aria-label="Rechercher une commande"
            className="admin-input !py-2 !pl-8 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((c) => {
            const count = c.key ? orders.filter((o) => o.category === c.key).length : orders.length;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  setCategory(c.key);
                  setLimit(PAGE);
                }}
                aria-pressed={category === c.key}
                className={`rounded-full px-3 py-1 text-xs ${
                  category === c.key ? "bg-[#4A2208] text-white" : "bg-[#f4ecda] text-[#4A2208] hover:bg-[#ecdfc0]"
                }`}
              >
                {c.label} ({number(count)})
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <Empty>Aucune commande ne correspond</Empty>
      ) : (
        <ul>
          {visible.slice(0, limit).map((o) => (
            <OrderRow key={o.id} order={o} onRefund={onRefund} />
          ))}
        </ul>
      )}
      {visible.length > limit && <MoreButton onClick={() => setLimit(limit + PAGE)} left={visible.length - limit} />}
    </Panel>
  );
}
