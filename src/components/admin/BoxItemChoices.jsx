/**
 * Réglages de personnalisation d'un article de box (admin) :
 * choix proposés (couleur, taille…) et articles de remplacement.
 */

import { useState } from "react";
import { Plus, X, Image as ImageIcon, Check, Package, Copy, Search } from "lucide-react";

const DEFAULT_TYPES = ["Couleur", "Taille", "Modèle"];

export function newChoiceId() {
  return Math.random().toString(36).slice(2, 10);
}

export async function uploadImage(file) {
  const formData = new FormData();
  formData.append("image", file);
  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${localStorage.getItem("rassoul_admin_token")}` },
    body: formData,
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.message || "Erreur lors de l'upload");
  return data.imageUrl;
}

/** Saisie d'un choix : nom, photo et supplément facultatifs */
export function ChoiceAdder({ placeholder, onAdd, priceLabel = "Supplément", children }) {
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [price, setPrice] = useState("");
  const [uploading, setUploading] = useState(false);

  async function handleFile(file) {
    setUploading(true);
    try {
      setImage(await uploadImage(file));
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  }

  function add() {
    if (!name.trim() || uploading) return;
    onAdd({ id: newChoiceId(), name: name.trim(), image: image || null, price: Number(price) || 0 });
    setName("");
    setImage("");
    setPrice("");
  }

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  };

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {children}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={onKeyDown}
        data-pending-choice
        placeholder={placeholder}
        className="flex-1 min-w-[130px] px-3 py-2 bg-white border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] focus:border-[#D7A12B] focus:outline-none"
      />
      <input
        type="number"
        min="0"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={`${priceLabel} F`}
        aria-label={`${priceLabel} en FCFA`}
        className="w-36 px-3 py-2 bg-white border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] focus:border-[#D7A12B] focus:outline-none"
      />
      <label
        className="w-9 h-9 rounded-lg bg-white border border-black/[0.12] flex items-center justify-center cursor-pointer overflow-hidden hover:border-[#D7A12B] flex-shrink-0"
        title="Photo (facultative)"
      >
        {uploading ? (
          <span className="text-[10px] text-neutral-400">…</span>
        ) : image ? (
          <img src={image} alt="" className="w-full h-full object-cover" />
        ) : (
          <ImageIcon size={13} className="text-neutral-400" />
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
      </label>
      <button
        type="button"
        onClick={add}
        disabled={!name.trim() || uploading}
        className="flex items-center gap-1 px-3 py-2 bg-[#D7A12B] text-[#0a0a0a] rounded-lg text-xs font-semibold disabled:opacity-40 hover:bg-[#E8B945] flex-shrink-0"
      >
        <Plus size={12} /> Ajouter
      </button>
    </div>
  );
}

export function ChoiceChips({ choices, onRemove }) {
  if (!choices?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {choices.map((c) => (
        <span
          key={c.id}
          className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full border border-black/[0.12] bg-white text-xs text-[#0a0a0a]"
        >
          {c.image ? (
            <img src={c.image} alt="" className="w-5 h-5 rounded-full object-cover" />
          ) : (
            <span className="w-1" />
          )}
          {c.name}
          {c.price > 0 && <span className="text-[#8B6914]">+{c.price.toLocaleString("fr-FR")} F</span>}
          <button
            type="button"
            onClick={() => onRemove(c.id)}
            aria-label={`Retirer ${c.name}`}
            className="text-neutral-400 hover:text-red-400"
          >
            <X size={11} />
          </button>
        </span>
      ))}
    </div>
  );
}

/** Ajoute des groupes de choix à ceux d'un article, sans doublon de nom */
function mergeGroups(current, incoming) {
  const result = current.map((g) => ({ ...g, options: [...g.options] }));
  for (const group of incoming) {
    let target = result.find((g) => g.type.toLowerCase() === group.type.toLowerCase());
    if (!target) {
      target = { type_id: group.type_id ?? null, type: group.type, options: [] };
      result.push(target);
    }
    for (const option of group.options) {
      if (!target.options.some((o) => o.name.toLowerCase() === option.name.toLowerCase())) {
        target.options.push({ ...option, id: newChoiceId() });
      }
    }
  }
  return result.filter((g) => g.options.length);
}

/** Choix « couleur, taille… » d'un article */
export function VariantEditor({ groups, variantTypes, onChange }) {
  const [type, setType] = useState("Couleur");
  const names = [...variantTypes.map((t) => t.name)];
  for (const name of DEFAULT_TYPES) {
    if (!names.some((n) => n.toLowerCase() === name.toLowerCase())) names.push(name);
  }
  const selectedType = names.find((n) => n.toLowerCase() === type.toLowerCase()) || names[0];

  function addOption(option) {
    const typeId = variantTypes.find((t) => t.name === selectedType)?.id ?? null;
    onChange(mergeGroups(groups, [{ type_id: typeId, type: selectedType, options: [option] }]));
  }

  function removeOption(groupType, optionId) {
    onChange(
      groups
        .map((g) =>
          g.type === groupType ? { ...g, options: g.options.filter((o) => o.id !== optionId) } : g
        )
        .filter((g) => g.options.length)
    );
  }

  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <div key={group.type}>
          <p className="text-[10px] uppercase tracking-wider text-neutral-400 mb-1">{group.type}</p>
          <ChoiceChips choices={group.options} onRemove={(id) => removeOption(group.type, id)} />
        </div>
      ))}
      <ChoiceAdder placeholder="Rouge, XL, Modèle 2…" onAdd={addOption}>
        <select
          value={selectedType}
          onChange={(e) => setType(e.target.value)}
          aria-label="Type de choix"
          className="px-3 py-2 bg-white border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] focus:border-[#D7A12B] focus:outline-none"
        >
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </ChoiceAdder>
    </div>
  );
}

/** Suppléments des modèles renvoyés par l'API : { [product_id]: montant } */
export function replacementPrices(replacements) {
  return Object.fromEntries((replacements || []).map((r) => [r.product_id, r.supplement || 0]));
}

/** Minuscules sans accents, pour comparer des noms d'articles */
export function normalizeName(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Produits de la boutique proposés à la place de l'article, avec leur supplément */
function ShopModels({ item, products, searchHint, onChange }) {
  const chosen = item.replacements || [];
  const prices = item.replacement_prices || {};
  const matches = (query) => {
    const wanted = normalizeName(query);
    return products.filter(
      (p) =>
        p.id !== item.product_id &&
        normalizeName(`${p.title} ${p.category || ""}`).includes(wanted)
    );
  };
  /* « Montre bracelet » : on cherche « montre » ; rien à proposer pour « Coran » → tout afficher */
  const hint = normalizeName(searchHint).split(" ")[0].replace(/s$/, "");
  const [query, setQuery] = useState(() => (hint && matches(hint).length ? hint : ""));
  const [included, setIncluded] = useState("");
  const found = matches(query);
  /* Les modèles déjà choisis restent visibles même si la recherche les exclut */
  const shown = [...found, ...products.filter((p) => chosen.includes(p.id) && !found.includes(p))];

  function setChosen(ids) {
    onChange({ replacements: ids });
  }

  function toggle(id) {
    setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  }

  /** « Inclus jusqu'à X » : le client paie ce qui dépasse */
  function applyIncludedPrice() {
    const limit = Number(included) || 0;
    onChange({
      replacement_prices: {
        ...prices,
        ...Object.fromEntries(
          products
            .filter((p) => chosen.includes(p.id))
            .map((p) => [p.id, Math.max(0, (Number(p.price) || 0) - limit)])
        ),
      },
    });
  }

  const fieldClass =
    "px-2 py-1.5 bg-white border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] focus:border-[#D7A12B] focus:outline-none";
  const buttonClass =
    "px-2.5 py-1.5 rounded-lg border border-black/[0.12] bg-white text-[11px] text-neutral-700 hover:border-[#D7A12B] disabled:opacity-40";

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-neutral-500">
        Ou par un modèle de la boutique, avec ses couleurs et tailles
        {chosen.length > 0 && ` (${chosen.length} choisi${chosen.length > 1 ? "s" : ""})`} :
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex-1 min-w-[150px]">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Chercher : montre, bague, sac…"
            aria-label="Chercher un produit de la boutique"
            className={`${fieldClass} w-full pl-7`}
          />
        </label>
        <button
          type="button"
          className={buttonClass}
          disabled={!found.length}
          onClick={() => setChosen([...new Set([...chosen, ...found.map((p) => p.id)])])}
        >
          Tout cocher ({found.length})
        </button>
        <button type="button" className={buttonClass} disabled={!chosen.length} onClick={() => setChosen([])}>
          Tout décocher
        </button>
      </div>

      {chosen.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-600">
          Inclus jusqu&apos;à
          <input
            type="number"
            min="0"
            value={included}
            onChange={(e) => setIncluded(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            aria-label="Prix inclus dans le box"
            className={`${fieldClass} w-24`}
          />
          F, au-delà le client paie la différence
          <button type="button" className={buttonClass} disabled={included === ""} onClick={applyIncludedPrice}>
            Calculer les suppléments
          </button>
        </div>
      )}

      <div className="space-y-1 max-h-56 overflow-y-auto">
        {shown.map((p) => {
          const checked = chosen.includes(p.id);
          const options = (p.variant_types || []).reduce((n, t) => n + (t.options?.length || 0), 0);
          return (
            <div
              key={p.id}
              className={`flex flex-wrap items-center gap-2 px-2 py-1.5 rounded border text-xs ${
                checked ? "bg-[#D7A12B]/10 border-[#D7A12B]/40" : "bg-white border-black/[0.12]"
              }`}
            >
              <button
                type="button"
                aria-pressed={checked}
                onClick={() => toggle(p.id)}
                className="flex items-center gap-2 flex-1 min-w-[200px] text-left"
              >
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                    checked ? "bg-[#D7A12B] border-[#D7A12B]" : "border-black/[0.15]"
                  }`}
                >
                  {checked && <Check size={10} className="text-[#0a0a0a]" />}
                </span>
                {p.image ? (
                  <img src={p.image} alt="" className="w-8 h-8 rounded object-cover flex-shrink-0" />
                ) : (
                  <Package size={12} className="text-neutral-400 flex-shrink-0" />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[#0a0a0a]">{p.title}</span>
                  <span className="block text-[10px] text-neutral-500">
                    {(Number(p.price) || 0).toLocaleString("fr-FR")} F
                    {options > 0 && ` · ${options} choix`}
                  </span>
                </span>
              </button>
              {checked && (
                <label className="flex items-center gap-1 ml-auto text-[10px] text-neutral-500 flex-shrink-0">
                  Supplément
                  <input
                    type="number"
                    min="0"
                    value={prices[p.id] ?? 0}
                    onChange={(e) =>
                      onChange({ replacement_prices: { ...prices, [p.id]: e.target.value } })
                    }
                    onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                    className={`${fieldClass} w-20`}
                  />
                  F
                </label>
              )}
            </div>
          );
        })}
        {shown.length === 0 && <p className="text-[11px] text-neutral-400 py-2">Aucun produit trouvé.</p>}
      </div>
    </div>
  );
}

/**
 * Panneau de réglages d'un article inclus.
 * `product` : produit du catalogue lié (absent pour un article libre).
 * `similar` : même article déjà réglé dans un autre box, pour recopier.
 * `searchHint` : nom de l'article, pour proposer les produits de la boutique du même genre.
 */
export default function BoxItemChoices({ item, product, similar, variantTypes, products, searchHint, onChange }) {
  const variants = item.variants || [];
  const alternatives = item.alternatives || [];
  const productGroups = (product?.variant_types || [])
    .filter((t) => t.options?.length)
    .map((t) => ({
      type_id: t.id,
      type: t.name,
      options: t.options.map((o) => ({
        name: o.name,
        image: o.image || null,
        price: Number(o.price_modifier) || 0,
      })),
    }));

  const shortcutClass =
    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/[0.12] bg-white text-[11px] text-neutral-700 hover:border-[#D7A12B]";

  return (
    <div className="mt-3 pt-3 border-t border-black/[0.08] space-y-4">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#0a0a0a]">Choix proposés au client</p>
        <p className="text-[11px] text-neutral-500">
          Couleurs, tailles… Le client devra en choisir un par type. Photo et supplément facultatifs.
        </p>
        {(productGroups.length > 0 || similar) && (
          <div className="flex flex-wrap gap-2">
            {productGroups.length > 0 && (
              <button
                type="button"
                className={shortcutClass}
                onClick={() => onChange({ variants: mergeGroups(variants, productGroups) })}
              >
                <Copy size={11} /> Reprendre les variantes du produit
              </button>
            )}
            {similar && (
              <button
                type="button"
                className={shortcutClass}
                onClick={() =>
                  onChange({
                    variants: mergeGroups(variants, similar.item.variants || []),
                    ...(similar.item.is_replaceable
                      ? {
                          is_replaceable: true,
                          alternatives: similar.item.alternatives || [],
                          replacements: (similar.item.replacements || []).map((r) => r.product_id),
                          replacement_prices: replacementPrices(similar.item.replacements),
                        }
                      : {}),
                  })
                }
              >
                <Copy size={11} /> Copier les réglages du box « {similar.boxName} »
              </button>
            )}
          </div>
        )}
        <VariantEditor
          groups={variants}
          variantTypes={variantTypes}
          onChange={(next) => onChange({ variants: next })}
        />
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-[#0a0a0a] cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(item.is_replaceable)}
            onChange={(e) => onChange({ is_replaceable: e.target.checked })}
            className="accent-[#D7A12B]"
          />
          Le client peut remplacer cet article
        </label>

        {item.is_replaceable && (
          <div className="space-y-3 border-l-2 border-[#D7A12B]/30 pl-3">
            <div className="space-y-2">
              <p className="text-[11px] text-neutral-500">Par un article que vous saisissez :</p>
              <ChoiceChips
                choices={alternatives}
                onRemove={(id) => onChange({ alternatives: alternatives.filter((a) => a.id !== id) })}
              />
              <ChoiceAdder
                placeholder="Nom de l'article de remplacement"
                onAdd={(choice) => onChange({ alternatives: [...alternatives, choice] })}
              />
            </div>

            {products.length > 0 && (
              <ShopModels item={item} products={products} searchHint={searchHint} onChange={onChange} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
