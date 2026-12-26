/** Parse montant (aligné backend orderPricing) */
function parseAmount(value) {
  if (value == null || value === "") return 0;
  if (typeof value === "number" && !Number.isNaN(value)) return Math.round(value);
  const cleaned = String(value).replace(/\s/g, "").replace(/[^\d.-]/g, "");
  const n = Number(cleaned);
  return Number.isNaN(n) ? 0 : Math.round(n);
}

/** Prix unitaire d'une ligne commande */
export function getOrderItemUnitPrice(item) {
  if (!item) return 0;
  if (item.unit_price != null) return parseAmount(item.unit_price);
  if (item.unitPrice != null) return parseAmount(item.unitPrice);
  const hasPromo = item.promo_active && item.promo_price != null;
  if (hasPromo) return parseAmount(item.promo_price);
  return parseAmount(item.price);
}

/** Total commande recalculé depuis les articles */
export function computeOrderTotal(items) {
  return (items || []).reduce((sum, item) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    return sum + getOrderItemUnitPrice(item) * qty;
  }, 0);
}

/* ------------------------------------------------------------------------
 * Promotions globales (admin → Promotions)
 *   - personalized : article que le client a demandé à personnaliser
 *   - general      : tout le reste (produits, coffrets, box cadeaux)
 * Priorité à la promo collective : quand elle est active pour l'article, elle
 * remplace la promo propre du produit (pas de cumul). Sinon la promo propre s'applique.
 * ---------------------------------------------------------------------- */

export const NO_PROMOTIONS = {
  personalized: { active: false, percent: 15 },
  general: { active: false, percent: 10 },
};

/** Une des deux promotions est active (le paiement à la livraison est alors masqué) */
export function isAnyPromoActive(promotions) {
  return Boolean(promotions?.personalized?.active || promotions?.general?.active);
}

/**
 * Paiement à la livraison proposé : promotions chargées et aucune active.
 * Revient automatiquement dès que l'admin désactive les promotions.
 */
export function isCashOnDeliveryAvailable(promotions) {
  return Boolean(promotions?.loaded) && !isAnyPromoActive(promotions);
}

/** Pourcentage de remise globale applicable (0 si aucune promo active) */
export function getPromoPercent(promotions, personalized = false) {
  const group = personalized ? promotions?.personalized : promotions?.general;
  const percent = Number(group?.percent);
  return group?.active && percent > 0 && percent < 100 ? percent : 0;
}

/**
 * @returns {{ listPrice: number, finalPrice: number, discountPercent: number, hasDiscount: boolean }}
 *   listPrice : prix normal (barré quand une remise s'applique)
 */
export function computePromoPrice({ listPrice, ownPrice = null, personalized = false }, promotions) {
  const list = Math.max(0, Math.round(Number(listPrice) || 0));
  const own = Number(ownPrice);
  const percent = getPromoPercent(promotions, personalized);
  let finalPrice = list;
  if (percent) finalPrice = Math.round((list * (100 - percent)) / 100);
  else if (ownPrice != null && own > 0 && own < list) finalPrice = Math.round(own);
  const hasDiscount = finalPrice < list;
  return {
    listPrice: list,
    finalPrice,
    hasDiscount,
    discountPercent: hasDiscount && list > 0 ? Math.round((1 - finalPrice / list) * 100) : 0,
  };
}

/** Date de fin de promo passée (aligné backend orderPriceCheck) ; sans date, la promo ne se termine pas */
function isPromoExpired(product) {
  return Boolean(product?.promo_ends_at) && new Date(product.promo_ends_at).getTime() <= Date.now();
}

/**
 * Prix d'un produit (carte, fiche, recherche)
 * @param {object} options.personalized - le client demande la personnalisation
 * @param {number} options.variantsExtra - suppléments des variantes choisies
 */
/**
 * Prix normal / promo propre d'un produit, avant remise globale.
 * Sert aussi à mémoriser une ligne panier (recalculée ensuite avec les promos en cours).
 */
export function getProductPriceInputs(product, { personalized = false, variantsExtra = 0 } = {}) {
  const isPersonalized = Boolean(personalized && product?.is_personalizable);
  const persoPrice = Number(product?.personalization_price);
  const usePersoPrice = isPersonalized && Number.isFinite(persoPrice) && persoPrice > 0;
  const extra = Number(variantsExtra) || 0;
  const listPrice = (usePersoPrice ? persoPrice : Number(product?.price) || 0) + extra;
  const ownPrice =
    !usePersoPrice && product?.promo_active && product?.promo_price && !isPromoExpired(product)
      ? Number(product.promo_price) + extra
      : null;
  return { listPrice, ownPrice, personalized: isPersonalized };
}

/**
 * Prix d'un produit (carte, fiche, recherche)
 * @param {object} options.personalized - le client demande la personnalisation
 * @param {number} options.variantsExtra - suppléments des variantes choisies
 */
export function getProductPricing(product, promotions, options = {}) {
  return computePromoPrice(getProductPriceInputs(product, options), promotions);
}

/** Prix d'une box cadeau (remise « autres articles ») */
export function getGiftBoxPricing(price, promotions) {
  return computePromoPrice({ listPrice: price }, promotions);
}

/** Prix d'une ligne du panier, recalculé avec les promotions en cours */
export function getCartLinePricing(item, promotions) {
  const product = item?.product;
  if (!product) return computePromoPrice({ listPrice: 0 }, promotions);
  if (product._cartListPrice != null) {
    return computePromoPrice(
      {
        listPrice: product._cartListPrice,
        /* La promo a pu se terminer depuis l'ajout au panier */
        ownPrice: isPromoExpired(product) ? null : product._cartOwnPrice,
        personalized: Boolean(product._cartPersonalized),
      },
      promotions
    );
  }
  /* Ancien format de panier : prix déjà figé */
  if (product._cartUnitPrice != null) {
    const unit = Number(product._cartUnitPrice) || 0;
    return { listPrice: unit, finalPrice: unit, hasDiscount: false, discountPercent: 0 };
  }
  return getProductPricing(product, promotions, { personalized: Boolean(item.personalization) });
}

export function getCartLineUnitPrice(item, promotions) {
  return getCartLinePricing(item, promotions).finalPrice;
}
