import {
  COFFRETS_CATEGORY_SLUG,
  GIFT_BOX_CATEGORY_SLUG,
  productInCategory,
} from "../constants/categories.js";

const CATEGORY_ALIASES = {
  [GIFT_BOX_CATEGORY_SLUG]: "box boxes cadeau cadeaux boîte boîtes gift",
  [COFFRETS_CATEGORY_SLUG]: "coffret coffrets cadeau cadeaux",
};

function normalizeText(value) {
  return value.toLowerCase().normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function getSearchTerms(query) {
  return normalizeText(query).split(" ").filter(Boolean);
}

function matchesTerms(terms, ...fields) {
  const text = normalizeText(fields.join(" "));
  const words = text.split(" ");

  return terms.every((term) => {
    const singular = term.length > 3 ? term.replace(/[sx]$/, "") : term;
    return text.includes(term) || (singular !== term && words.includes(singular));
  });
}

export function matchesCategory(category, terms) {
  return matchesTerms(terms, category.name, category.slug, CATEGORY_ALIASES[category.slug]);
}

export function matchesProduct(product, terms, categoryName) {
  const aliases = productInCategory(product, COFFRETS_CATEGORY_SLUG)
    ? CATEGORY_ALIASES[COFFRETS_CATEGORY_SLUG]
    : undefined;
  return matchesTerms(
    terms, product.title, product.description, product.category_name,
    product.category_slug, product.category, categoryName, aliases
  );
}

export function matchesGiftBox(box, terms) {
  return matchesTerms(terms, box.name, box.description, CATEGORY_ALIASES[GIFT_BOX_CATEGORY_SLUG]);
}
