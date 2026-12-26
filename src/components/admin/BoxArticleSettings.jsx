/**
 * « Régler par article » : les choix d'un article (Montre, Coran…) se définissent une
 * seule fois et s'appliquent à tous les box personnalisables qui le contiennent.
 */

import { useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Package } from "lucide-react";
import BoxItemChoices, { normalizeName, replacementPrices } from "./BoxItemChoices";

const settingsScore = (item) =>
  (item.variants || []).reduce((n, g) => n + g.options.length, 0) +
  (item.alternatives?.length || 0) +
  (item.replacements?.length || 0);

/** Ce qui est comparé et enregistré, pour repérer les box réglés différemment */
function signature(item) {
  return JSON.stringify([
    Boolean(item.is_replaceable),
    (item.variants || []).map((g) => [g.type, g.options.map((o) => [o.name, o.price])]),
    (item.alternatives || []).map((a) => [a.name, a.price]),
    (item.replacements || []).map((r) => [r.product_id, r.supplement || 0]),
  ]);
}

/** Articles des box personnalisables, regroupés par nom */
function groupArticles(giftBoxes) {
  const groups = new Map();
  for (const box of giftBoxes.filter((b) => b.is_customizable)) {
    for (const item of box.items || []) {
      const key = normalizeName(item.title);
      if (!groups.has(key)) groups.set(key, { key, title: item.title.trim(), uses: [] });
      groups.get(key).uses.push({ box, item });
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.uses.length - a.uses.length || a.title.localeCompare(b.title, "fr")
  );
}

function toDraft(group) {
  /* Point de départ : l'exemplaire le mieux réglé */
  const best = group.uses.reduce((a, b) => (settingsScore(b.item) > settingsScore(a.item) ? b : a)).item;
  return {
    is_replaceable: Boolean(best.is_replaceable),
    variants: best.variants || [],
    alternatives: best.alternatives || [],
    replacements: (best.replacements || []).map((r) => r.product_id),
    replacement_prices: replacementPrices(best.replacements),
  };
}

export default function BoxArticleSettings({ giftBoxes, products, variantTypes, onSaved }) {
  const groups = useMemo(() => groupArticles(giftBoxes), [giftBoxes]);
  const [openKey, setOpenKey] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const group = groups.find((g) => g.key === openKey);
  const boxCount = group ? new Set(group.uses.map((u) => u.box.id)).size : 0;
  const differ = group && new Set(group.uses.map((u) => signature(u.item))).size > 1;

  function open(target) {
    setOpenKey(target.key);
    setDraft(toDraft(target));
    setMessage(null);
  }

  async function apply(e) {
    const pending = [...e.currentTarget.closest("[data-article-editor]").querySelectorAll("[data-pending-choice]")]
      .find((input) => input.value.trim());
    if (pending) {
      setMessage({ error: `Cliquez sur « Ajouter » pour garder « ${pending.value.trim()} », ou effacez le champ.` });
      pending.focus();
      return;
    }

    setSaving(true);
    setMessage(null);
    const failed = [];
    for (const { box, item } of group.uses) {
      try {
        const res = await fetch(`/api/gift-boxes/${box.id}/items/${item.item_id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("rassoul_admin_token")}`,
          },
          body: JSON.stringify({
            ...draft,
            /* Un article du catalogue ne se remplace pas par lui-même */
            replacements: draft.replacements.filter((id) => id !== item.product_id),
          }),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message);
      } catch {
        failed.push(box.name);
      }
    }
    await onSaved();
    setSaving(false);
    setMessage(
      failed.length
        ? { error: `Non enregistré pour : ${failed.join(", ")}. Réessayez.` }
        : { ok: `Réglages appliqués à ${boxCount} box.` }
    );
  }

  if (group) {
    return (
      <div data-article-editor className="admin-card border border-[#D7A12B]/30 rounded-xl p-4 space-y-3">
        <button
          type="button"
          onClick={() => setOpenKey(null)}
          className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-[#0a0a0a]"
        >
          <ArrowLeft size={13} /> Tous les articles
        </button>
        <div>
          <h2 className="text-lg font-semibold text-[#0a0a0a]">{group.title}</h2>
          <p className="text-xs text-neutral-500">
            Dans {boxCount} box : {group.uses.map((u) => u.box.name.trim()).join(", ")}
          </p>
          {differ && (
            <p className="mt-2 text-xs text-[#8B6914]">
              Ces box n&apos;ont pas tous les mêmes réglages : « Appliquer » les remplace par ceux ci-dessous.
            </p>
          )}
        </div>

        <BoxItemChoices
          key={group.key}
          item={draft}
          variantTypes={variantTypes}
          products={products}
          searchHint={group.title}
          onChange={(patch) => {
            setMessage(null);
            setDraft((prev) => ({ ...prev, ...patch }));
          }}
        />

        {message?.error && <p role="alert" className="text-sm text-red-500">{message.error}</p>}
        {message?.ok && (
          <p role="status" className="flex items-center gap-1 text-sm text-emerald-600">
            <Check size={14} /> {message.ok}
          </p>
        )}
        <button
          type="button"
          onClick={apply}
          disabled={saving}
          className="w-full py-3 bg-[#D7A12B] text-[#0a0a0a] font-semibold text-sm rounded-lg hover:bg-[#E8B945] disabled:opacity-50"
        >
          {saving ? "Enregistrement…" : `Appliquer à ${boxCount} box`}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-neutral-500">
        Réglez un article une seule fois : ses choix s&apos;appliquent à tous les box personnalisables qui le
        contiennent.
      </p>
      {groups.length === 0 && (
        <p className="text-sm text-neutral-400 py-6 text-center">
          Aucun article dans un box personnalisable.
        </p>
      )}
      {groups.map((g) => {
        const done = g.uses.filter((u) => settingsScore(u.item) > 0).length;
        const image = g.uses.find((u) => u.item.image)?.item.image;
        return (
          <button
            key={g.key}
            type="button"
            onClick={() => open(g)}
            className="admin-card w-full flex items-center gap-3 px-4 py-3 rounded-lg border border-black/[0.08] text-left hover:border-[#D7A12B]/50"
          >
            {image ? (
              <img src={image} alt="" className="w-10 h-10 rounded object-cover" />
            ) : (
              <span className="w-10 h-10 rounded admin-thumb flex items-center justify-center">
                <Package size={14} className="text-neutral-400" />
              </span>
            )}
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium text-[#0a0a0a] truncate">{g.title}</span>
              <span className="block text-xs text-neutral-500">
                {g.uses.length} box
              </span>
            </span>
            <span className={`text-xs ${done ? "text-emerald-600" : "text-neutral-400"}`}>
              {done === 0 ? "À régler" : done === g.uses.length ? "Réglé" : `Réglé ${done}/${g.uses.length}`}
            </span>
            <ChevronRight size={14} className="text-neutral-400" />
          </button>
        );
      })}
    </div>
  );
}
