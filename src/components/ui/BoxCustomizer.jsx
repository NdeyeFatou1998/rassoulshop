/**
 * Personnalisation d'un box par le client : remplacer un article, choisir
 * couleur / taille…, ajouter des articles en option.
 */

import { useState } from "react";
import { Check, Package, Plus } from "lucide-react";
import ChoicePicker from "./ChoicePicker";
import { thumbnail } from "../../utils/thumbnail";
import {
  getReplacementChoices,
  getChosenReplacement,
  getVariantGroups,
  getSelectedOption,
} from "../../utils/boxOptions";

const fmt = (n) => (Number(n) || 0).toLocaleString("fr-FR");

/* Valeur de « garder l'article d'origine » dans le sélecteur */
const ORIGINAL = "original";
const ADDONS_SHOWN = 4;

const titleClass = "text-[10px] uppercase tracking-[0.22em] text-[#8B6914] font-semibold mb-1.5";

function Thumb({ src, className = "w-14 h-14" }) {
  return (
    <div
      className={`${className} flex-shrink-0 rounded-lg overflow-hidden bg-neutral-100 border border-black/[0.06] flex items-center justify-center`}
    >
      {src ? (
        <img src={thumbnail(src, 160)} alt="" className="w-full h-full object-cover" />
      ) : (
        <Package size={16} className="text-neutral-300" />
      )}
    </div>
  );
}

/** Choix couleur / taille… d'un article */
function VariantRows({ item, selections, onChange }) {
  return getVariantGroups(item, selections).map((group) => {
    const current = getSelectedOption(item, group, selections);
    return (
      <ChoicePicker
        key={group.type}
        label={
          <>
            {group.type} ·{" "}
            <span className={current ? "text-[#0a0a0a]" : "text-[#8B6914] font-semibold"}>
              {current ? current.name : "à choisir"}
            </span>
          </>
        }
        sheetTitle={`${group.type} · ${getChosenReplacement(item, selections)?.title || item.title}`}
        options={group.options.map((o) => ({ key: o.id, label: o.name, image: o.image, price: Number(o.price) || 0 }))}
        selectedKey={current?.id}
        onSelect={(id) =>
          onChange((prev) => ({
            ...prev,
            variants: {
              ...prev.variants,
              [item.item_id]: { ...prev.variants[item.item_id], [group.type]: id },
            },
          }))
        }
      />
    );
  });
}

export function boxItemAnchor(itemId) {
  return `box-item-${itemId}`;
}

export function isItemConfigurable(item) {
  return getReplacementChoices(item).length > 0 || (item.variants || []).some((g) => g.options?.length);
}

export default function BoxCustomizer({ box, selections, onChange }) {
  const [showAllAddons, setShowAllAddons] = useState(false);
  if (!box.is_customizable) return null;
  const items = (box.items || []).filter(isItemConfigurable);
  const addons = box.addons || [];
  /* Longue liste d'ajouts : les premiers et ceux déjà ajoutés, le reste à la demande */
  const shownAddons = showAllAddons
    ? addons
    : addons.filter((item, index) => index < ADDONS_SHOWN || selections.addons[item.item_id]);

  function replace(itemId, key) {
    onChange((prev) => {
      const replacements = { ...prev.replacements };
      if (key) replacements[itemId] = key;
      else delete replacements[itemId];
      return { ...prev, replacements };
    });
  }

  return (
    <>
      {items.length > 0 && (
        <div>
          <h2 className={titleClass}>Personnalisez votre box</h2>
          <p className="text-xs text-neutral-500 mb-3">Choisissez ou remplacez les articles à votre goût.</p>
          <div className="space-y-3">
            {items.map((item) => {
              const replacements = getReplacementChoices(item);
              const chosen = getChosenReplacement(item, selections);
              const optionImage = getVariantGroups(item, selections)
                .map((g) => getSelectedOption(item, g, selections)?.image)
                .find(Boolean);
              return (
                <div
                  key={item.item_id}
                  id={boxItemAnchor(item.item_id)}
                  className="scroll-mt-24 rounded-xl border border-black/[0.08] bg-white p-3 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <Thumb src={optionImage || chosen?.image || item.image} />
                    <p className="text-sm font-semibold text-[#0a0a0a]">
                      {chosen?.title || item.title}
                      {item.quantity > 1 && <span className="text-neutral-400 font-normal"> ×{item.quantity}</span>}
                    </p>
                  </div>

                  {replacements.length > 0 && (
                    <ChoicePicker
                      label="Remplacer par"
                      sheetTitle={`Remplacer « ${item.title} » par`}
                      zeroLabel="Inclus"
                      options={[
                        { key: ORIGINAL, label: item.title, image: item.image, price: 0 },
                        ...replacements.map((r) => ({ key: r.key, label: r.title, image: r.image, price: r.price })),
                      ]}
                      selectedKey={chosen?.key || ORIGINAL}
                      onSelect={(key) => replace(item.item_id, key === ORIGINAL ? null : key)}
                    />
                  )}

                  <VariantRows item={item} selections={selections} onChange={onChange} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {addons.length > 0 && (
        <div>
          <h2 className={titleClass}>Ajoutez des articles</h2>
          <p className="text-xs text-neutral-500 mb-3">En option : leur prix s&apos;ajoute au box.</p>
          <div className="space-y-3">
            {shownAddons.map((item) => {
              const added = Boolean(selections.addons[item.item_id]);
              const price = (Number(item.addon_price) || 0) * (item.quantity || 1);
              return (
                <div
                  key={item.item_id}
                  className={`rounded-xl border p-3 space-y-3 ${
                    added ? "border-[#D7A12B]/45 bg-[#D7A12B]/[0.06]" : "border-black/[0.08] bg-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Thumb src={item.image} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#0a0a0a]">
                        {item.title}
                        {item.quantity > 1 && <span className="text-neutral-400 font-normal"> ×{item.quantity}</span>}
                      </p>
                      <p className="text-xs text-[#8B6914]">+{fmt(price)} FCFA</p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={added}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          addons: { ...prev.addons, [item.item_id]: !added },
                        }))
                      }
                      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold flex-shrink-0 ${
                        added ? "bg-[#D7A12B] text-[#0a0a0a]" : "bg-[#0a0a0a] text-white"
                      }`}
                    >
                      {added ? <Check size={12} /> : <Plus size={12} />}
                      {added ? "Ajouté" : "Ajouter"}
                    </button>
                  </div>
                  {added && <VariantRows item={item} selections={selections} onChange={onChange} />}
                </div>
              );
            })}
          </div>
          {shownAddons.length < addons.length && (
            <button
              type="button"
              onClick={() => setShowAllAddons(true)}
              className="mt-3 w-full py-3 rounded-xl border border-dashed border-[#D7A12B]/60 text-xs font-semibold text-[#8B6914]"
            >
              Voir les {addons.length - shownAddons.length} autres articles
            </button>
          )}
        </div>
      )}
    </>
  );
}
