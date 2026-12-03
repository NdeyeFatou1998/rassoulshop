/**
 * Page Admin Promotions — /admin/promotions
 *
 * Deux remises globales, activables séparément :
 *  - Articles personnalisés : article dont le client demande la personnalisation
 *  - Tout le reste : produits, coffrets et box cadeaux
 * Appliquées partout sur le site (cartes, fiches, recherche, panier, checkout).
 */

import { useEffect, useState } from "react";
import { BadgePercent, Check, AlertCircle, PenLine, ShoppingBag } from "lucide-react";
import { fetchAdminPromotions, updatePromotions } from "../../services/adminApi";
import { NO_PROMOTIONS } from "../../utils/pricing";

const GROUPS = [
  {
    key: "personalized",
    title: "Articles personnalisés",
    icon: PenLine,
    help: "Quand le client demande à personnaliser un article (texte, prénom, gravure…). Ne concerne pas les articles simplement personnalisables mais commandés sans personnalisation.",
  },
  {
    key: "general",
    title: "Tout le reste",
    icon: ShoppingBag,
    help: "Tous les autres articles : produits sans personnalisation, coffrets et box cadeaux.",
  },
];

function toForm(promotions) {
  return {
    personalized: { active: promotions.personalized.active, percent: String(promotions.personalized.percent) },
    general: { active: promotions.general.active, percent: String(promotions.general.percent) },
  };
}

export default function AdminPromotions() {
  const [form, setForm] = useState(() => toForm(NO_PROMOTIONS));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchAdminPromotions()
      .then((data) => data && setForm(toForm(data)))
      .catch((err) => setError(err.message || "Impossible de charger les promotions"))
      .finally(() => setLoading(false));
  }, []);

  function updateGroup(key, patch) {
    setSuccess("");
    setForm((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    const payload = {};
    for (const { key, title } of GROUPS) {
      const percent = parseInt(form[key].percent, 10);
      if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
        setError(`${title} : entrez un pourcentage entre 1 et 90`);
        return;
      }
      payload[key] = { active: form[key].active, percent };
    }

    setSaving(true);
    try {
      const saved = await updatePromotions(payload);
      setForm(toForm(saved));
      window.dispatchEvent(new Event("rassoul:promotions-updated"));
      setSuccess("Promotions enregistrées — le site est à jour");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#0a0a0a] flex items-center gap-2">
          <BadgePercent size={20} className="text-[#D7A12B]" />
          Promotions
        </h2>
        <p className="text-sm text-neutral-500 mt-1">
          Une fois activée, la remise s&apos;applique partout : cartes produits, fiches, coffrets, box cadeaux,
          recherche, panier et paiement. Le prix normal reste affiché barré à côté du prix promo.
          La promo collective est prioritaire : elle remplace la promo propre d&apos;un produit (pas de cumul). Désactivée, chaque produit retrouve sa propre promo.
        </p>
      </div>

      {success && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center gap-2 text-emerald-600 text-sm">
          <Check size={16} />
          {success}
        </div>
      )}
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center gap-2 text-red-500 text-sm">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        {GROUPS.map(({ key, title, icon: Icon, help }) => {
          const group = form[key];
          const inputId = `promo-${key}-percent`;
          return (
            <div key={key} className="admin-card border border-black/[0.08] rounded-xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-2">
                  <Icon size={16} className="text-[#D7A12B] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-medium text-[#0a0a0a]">{title}</h3>
                    <p className="text-xs text-neutral-500 mt-1">{help}</p>
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none shrink-0">
                  <span className={`text-xs font-semibold ${group.active ? "text-emerald-600" : "text-neutral-400"}`}>
                    {group.active ? "Active" : "Inactive"}
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={group.active}
                    disabled={loading}
                    onChange={(e) => updateGroup(key, { active: e.target.checked })}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`relative w-10 h-6 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#D7A12B] ${
                      group.active ? "bg-[#D7A12B]" : "bg-neutral-300"
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        group.active ? "translate-x-4" : ""
                      }`}
                    />
                  </span>
                </label>
              </div>

              <div className="mt-4">
                <label htmlFor={inputId} className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">
                  Remise (%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={inputId}
                    type="number"
                    min={1}
                    max={90}
                    step={1}
                    value={group.percent}
                    onChange={(e) => updateGroup(key, { percent: e.target.value })}
                    disabled={loading}
                    required
                    className="w-28 px-3 py-2.5 bg-neutral-50 border border-black/[0.12] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none disabled:opacity-50"
                  />
                  <span className="text-sm text-neutral-500">
                    Exemple : 10 000 FCFA →{" "}
                    <strong className="text-[#0a0a0a]">
                      {Math.round((10000 * (100 - (parseInt(group.percent, 10) || 0))) / 100).toLocaleString("fr-FR")} FCFA
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="submit"
          disabled={saving || loading}
          className="w-full py-2.5 bg-[#D7A12B] text-[#0a0a0a] rounded-lg text-sm font-semibold hover:bg-[#E8B945] disabled:opacity-50 transition-colors"
        >
          {saving ? "Enregistrement..." : "Enregistrer les promotions"}
        </button>
      </form>
    </div>
  );
}
