/**
 * Personnalisation d'un box cadeau par le client : choix par article (couleur, taille…),
 * remplacement d'un article et articles ajoutés en option.
 *
 * `selections` : {
 *   replacements: { [item_id]: clé du remplaçant },
 *   variants:     { [item_id]: { [type]: id de l'option } },
 *   addons:       { [item_id]: true },
 * }
 */

/** Remplaçants d'un article : produits du catalogue puis articles saisis par l'admin */
export function getReplacementChoices(item) {
  if (!item?.is_replaceable) return [];
  /* Modèles de la boutique : supplément fixé par l'admin, couleurs et tailles du produit */
  const catalogue = (item.replacements || [])
    .filter((r) => r.active !== false)
    .map((r) => ({
      key: `p-${r.product_id}`,
      title: r.title,
      image: r.image,
      price: Number(r.supplement) || 0,
      variants: r.variants || [],
    }));
  const free = (item.alternatives || []).map((a) => ({
    key: `a-${a.id}`,
    title: a.name,
    image: a.image,
    price: Number(a.price) || 0,
  }));
  return [...catalogue, ...free];
}

export function getChosenReplacement(item, selections) {
  const key = selections.replacements[item.item_id];
  if (!key) return null;
  return getReplacementChoices(item).find((c) => c.key === key) || null;
}

/** Article remplacé : ses choix laissent place à ceux du modèle qui le remplace */
export function getVariantGroups(item, selections) {
  const replacement = getChosenReplacement(item, selections);
  const groups = replacement ? replacement.variants : item?.variants;
  return (groups || []).filter((g) => g.options?.length);
}

/** Option retenue ; une seule option possible = retenue d'office */
export function getSelectedOption(item, group, selections) {
  if (group.options.length === 1) return group.options[0];
  const id = selections.variants[item.item_id]?.[group.type];
  return group.options.find((o) => o.id === id) || null;
}

/** Articles effectivement livrés : ceux de la box + les options ajoutées */
export function getDeliveredItems(box, selections) {
  if (!box) return [];
  const addons = box.is_customizable
    ? (box.addons || []).filter((a) => selections.addons[a.item_id])
    : [];
  return [...(box.items || []), ...addons];
}

/** Choix encore à faire, ex. « Dialabe : Taille » */
export function getMissingChoices(box, selections) {
  if (!box?.is_customizable) return [];
  return getDeliveredItems(box, selections).flatMap((item) =>
    getVariantGroups(item, selections)
      .filter((group) => !getSelectedOption(item, group, selections))
      .map((group) => `${getChosenReplacement(item, selections)?.title || item.title} : ${group.type}`)
  );
}

/** Le client demande un texte sur le box, et l'admin l'a activé pour ce box */
export function wantsBoxText(box, selections) {
  return Boolean(box?.allow_text && selections.boxText);
}

/** Suppléments (texte, options payantes, remplaçants et articles ajoutés), hors remise */
export function getBoxExtras(box, selections) {
  const lines = [];
  if (wantsBoxText(box, selections) && Number(box.text_price) > 0) {
    lines.push({ label: "Texte sur le box", price: Number(box.text_price) });
  }
  if (!box?.is_customizable) return lines;
  for (const item of getDeliveredItems(box, selections)) {
    if (item.is_addon) {
      lines.push({
        label: item.title,
        price: (Number(item.addon_price) || 0) * (item.quantity || 1),
      });
    }
    const replacement = getChosenReplacement(item, selections);
    if (replacement?.price) lines.push({ label: replacement.title, price: replacement.price });
    for (const group of getVariantGroups(item, selections)) {
      const option = getSelectedOption(item, group, selections);
      if (option?.price) {
        lines.push({
          label: `${replacement?.title || item.title} · ${option.name}`,
          price: Number(option.price),
        });
      }
    }
  }
  return lines;
}

/**
 * Choix effectifs envoyés avec la commande : le serveur recalcule le prix à partir d'eux
 * (backend : utils/boxSelection.js). Les choix sans effet (article remplacé, option non
 * ajoutée) sont retirés.
 */
export function buildBoxSelection(box, selections) {
  const result = { replacements: {}, variants: {}, addons: {} };
  if (wantsBoxText(box, selections)) result.box_text = true;
  if (!box?.is_customizable) return result;
  for (const item of getDeliveredItems(box, selections)) {
    const id = item.item_id;
    if (item.is_addon) result.addons[id] = true;
    const replacement = getChosenReplacement(item, selections);
    if (replacement) result.replacements[id] = replacement.key;
    for (const group of getVariantGroups(item, selections)) {
      const option = getSelectedOption(item, group, selections);
      if (option) result.variants[id] = { ...result.variants[id], [group.type]: option.id };
    }
  }
  return result;
}

/** Récapitulatif joint à la commande (panier, admin, email, facture) */
export function describeBoxChoices(box, selections) {
  const parts = wantsBoxText(box, selections) ? ["Texte sur le box"] : [];
  if (!box?.is_customizable) return parts;
  for (const item of getDeliveredItems(box, selections)) {
    const replacement = getChosenReplacement(item, selections);
    const chosen = getVariantGroups(item, selections)
      .map((group) => {
        const option = getSelectedOption(item, group, selections);
        return option ? `${group.type} ${option.name}` : null;
      })
      .filter(Boolean)
      .join(", ");
    const quantity = item.quantity > 1 ? ` x${item.quantity}` : "";

    if (item.is_addon) {
      parts.push(`Ajouté : ${item.title}${quantity}${chosen ? ` (${chosen})` : ""}`);
    } else if (replacement) {
      parts.push(`${item.title} → ${replacement.title}${chosen ? ` (${chosen})` : ""}`);
    } else if (chosen) {
      parts.push(`${item.title} : ${chosen}`);
    }
  }
  return parts;
}
