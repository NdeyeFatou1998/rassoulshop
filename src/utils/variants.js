/**
 * @param {object} product
 * @param {Record<string|number, {id, name, price_modifier}>} selectedVariants
 */
export function buildSelectedVariantsList(product, selectedVariants = {}) {
  const types = product?.variant_types || [];
  return Object.entries(selectedVariants || {})
    .filter(([, v]) => v && v.name)
    .map(([typeId, v]) => {
      const type = types.find((t) => String(t.id) === String(typeId));
      return {
        type_id: Number(typeId) || type?.id || null,
        type: type?.name || "Variante",
        id: v.id,
        name: v.name,
        price_modifier: Number(v.price_modifier) || 0,
      };
    });
}

/** Type de variante « Couleur » (utilisé pour les boîtes VIP) */
export function isColorType(name) {
  return /^couleurs?$/i.test(String(name || "").trim());
}

/** Couleurs proposées par un produit : [{ id, name, image }] */
export function getColorOptions(product) {
  return (product?.variant_types || [])
    .filter((t) => isColorType(t.name))
    .flatMap((t) => t.options || []);
}
