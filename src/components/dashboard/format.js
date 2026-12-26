/** Formats et libellés communs du tableau de bord. */

export const METHODS = {
  wave: { label: "Wave", color: "#257de0" },
  orange_money: { label: "Orange Money", color: "#f47230" },
};

export const METHOD_KEYS = Object.keys(METHODS);

/* Anciennes commandes sans paiement en ligne : ni filtre ni carte, juste affichables */
export const OTHER_METHOD = { label: "Autre", color: "#94a3b8" };

export const ORDER_STATUS = {
  pending: { label: "En attente", cls: "bg-amber-100 text-amber-800" },
  confirmed: { label: "Confirmée", cls: "bg-blue-100 text-blue-800" },
  shipped: { label: "Expédiée", cls: "bg-purple-100 text-purple-800" },
  delivered: { label: "Livrée", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "Annulée", cls: "bg-red-100 text-red-700" },
  refunded: { label: "Remboursée", cls: "bg-rose-100 text-rose-700" },
};

export const number = (n) => (n || 0).toLocaleString("fr-FR");
export const money = (n) => `${number(n)} FCFA`;

export function compact(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000) return `${(n / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k`;
  return String(n);
}

/* Les dates de l'API sont à l'heure de Dakar (UTC) : on les formate sans décalage */
const format = (iso, options) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options })
    .format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))
    .replace(/^1 /, "1er ");

export const shortDate = (iso) => format(iso, { day: "numeric", month: "short", year: "numeric" });
export const longDate = (iso) => format(iso, { day: "numeric", month: "long", year: "numeric" });
export const monthName = (month) => format(`${month}-01`, { month: "long", year: "numeric" });
export const monthShort = (month) => format(`${month}-01`, { month: "short" }).replace(".", "");

export const todayIso = () => new Date().toISOString().slice(0, 10);

export function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function monthBounds(month) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function periodLabel(from, to) {
  if (!from && !to) return "Depuis la première commande";
  if (from && from === to) return `Le ${longDate(from)}`;
  if (!from) return `Jusqu'au ${longDate(to)}`;
  if (!to) return `Depuis le ${longDate(from)}`;
  return `Du ${longDate(from)} au ${longDate(to)}`;
}
