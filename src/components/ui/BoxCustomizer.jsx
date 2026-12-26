/**
 * Personnalisation d'un box par le client : remplacer un article, choisir
 * couleur / taille…, ajouter des articles en option.
 */

import { Check, Package, Plus } from "lucide-react";
import {
  getReplacementChoices,
  getChosenReplacement,
  getVariantGroups,
  getSelectedOption,
} from "../../utils/boxOptions";

const fmt = (n) => (Number(n) || 0).toLocaleString("fr-FR");

const titleClass = "text-[10px] uppercase tracking-[0.22em] text-[#8B6914] font-semibold mb-1.5";

function Thumb({ src, className = "w-14 h-14" }) {
  return (
    <div
      className={`${className} flex-shrink-0 rounded-lg overflow-hidden bg-neutral-100 border border-black/[0.06] flex items-center justify-center`}
    >
      {src ? (
        <img src={src} alt="" className="w-full h-full object-cover" />
      ) : (
        <Package size={16} className="text-neutral-300" />
      )}
    </div>
  );
}

function Choice({ selected, image, label, price, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg border bg-white text-xs text-left transition-all ${
        image ? "p-1 pr-3" : "px-3 py-2"
      } ${
        selected
          ? "border-[#D7A12B] ring-1 ring-[#D7A12B]/40 text-[#8B6914] font-semibold"
          : "border-black/[0.10] text-[#0a0a0a] hover:border-[#D7A12B]/40"
      }`}
    >
      {image && <img src={image} alt="" className="w-12 h-12 rounded-md object-cover" />}
      <span>
        {label}
        {price > 0 && <span className="block text-[10px] text-[#8B6914]">+{fmt(price)} FCFA</span>}
      </span>
      {selected && <Check size={11} className="text-[#D7A12B] flex-shrink-0" />}
    </button>
  );
}

/** Choix couleur / taille… d'un article */
function VariantRows({ item, selections, onChange }) {
  return getVariantGroups(item, selections).map((group) => {
    const current = getSelectedOption(item, group, selections);
    return (
      <div key={group.type}>
        <p className="text-[11px] text-neutral-500 mb-1.5">
          {group.type} ·{" "}
          <span className={current ? "text-[#0a0a0a]" : "text-[#8B6914] font-semibold"}>
            {current ? current.name : "à choisir"}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {group.options.map((option) => (
            <Choice
              key={option.id}
              selected={current?.id === option.id}
              image={option.image}
              label={option.name}
              price={Number(option.price)}
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  variants: {
                    ...prev.variants,
                    [item.item_id]: { ...prev.variants[item.item_id], [group.type]: option.id },
                  },
                }))
              }
            />
          ))}
        </div>
      </div>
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
  if (!box.is_customizable) return null;
  const items = (box.items || []).filter(isItemConfigurable);
  const addons = box.addons || [];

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
                    <div>
                      <p className="text-[11px] text-neutral-500 mb-1.5">Remplacer par</p>
                      <div className="flex flex-wrap gap-2">
                        <Choice
                          selected={!chosen}
                          image={item.image}
                          label={item.title}
                          onClick={() => replace(item.item_id, null)}
                        />
                        {replacements.map((r) => (
                          <Choice
                            key={r.key}
                            selected={chosen?.key === r.key}
                            image={r.image}
                            label={r.title}
                            price={r.price}
                            onClick={() => replace(item.item_id, r.key)}
                          />
                        ))}
                      </div>
                    </div>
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
            {addons.map((item) => {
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
        </div>
      )}
    </>
  );
}
