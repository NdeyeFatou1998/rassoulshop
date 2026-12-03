/**
 * SearchOverlay — Recherche globale du catalogue
 * Ouvert via l'icône loupe dans la navbar
 */

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Gift, Package, LayoutGrid, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { fetchCategoriesFull, fetchGiftBoxes, fetchProducts } from "../../services/api";
import { COFFRETS_CATEGORY_SLUG, GIFT_BOX_CATEGORY_SLUG, isHiddenShopCategory, productInCategory } from "../../constants/categories";
import { getSearchTerms, matchesCategory, matchesGiftBox, matchesProduct } from "../../utils/catalogSearch";
import { usePromotions } from "../../context/PromotionsContext";
import { getGiftBoxPricing, getProductPricing } from "../../utils/pricing";

const GOLD = "#D7A12B";
const FALLBACK_PRODUCT_IMAGE = "/assets/images/WhatsApp Image 2026-03-24 at 01.34.16.jpeg";
const RESULT_LINK = "flex min-w-0 items-center gap-2 rounded-xl border border-[#D7A12B]/[0.15] bg-white/[0.04] p-2.5 transition-colors hover:bg-[#D7A12B]/[0.08]";
const CATALOG_SECTIONS = [
  { slug: GIFT_BOX_CATEGORY_SLUG, name: "Box cadeaux", path: "/gift-boxes", icon: Gift },
  { slug: COFFRETS_CATEGORY_SLUG, name: "Coffrets", path: "/coffrets", icon: Package },
];

function SearchItems({ title, items, icon: Icon, onClose }) {
  if (!items.length) return null;

  return (
    <section>
      <h2 className="text-[9px] uppercase tracking-[0.25em] font-bold mb-3" style={{ color: GOLD }}>
        {title}
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map(({ path, name, image, category, price, listPrice }) => (
          <Link key={path} to={path} onClick={onClose} className={RESULT_LINK}>
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg overflow-hidden shrink-0 flex items-center justify-center bg-[#2a2416]">
              {image ? (
                <img src={image} alt="" className="w-full h-full object-cover" />
              ) : (
                <Icon size={20} style={{ color: GOLD }} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold truncate text-[#F3CF5C]">{name}</p>
              {category && <p className="text-[9px] mt-0.5 truncate text-white/50">{category}</p>}
              {price != null && (
                <p className="text-[11px] font-bold mt-1 text-[#f0ead8]">
                  {Number(price).toLocaleString("fr-FR")}
                  <span className="text-[8px] ml-0.5 text-white/55">FCFA</span>
                  {listPrice > price && (
                    <span className="ml-1.5 text-[9px] font-normal text-white/40 line-through">
                      {Number(listPrice).toLocaleString("fr-FR")}
                    </span>
                  )}
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function SearchOverlay({ open, onClose }) {
  const navigate = useNavigate();
  const promotions = usePromotions();
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    if (!open || catalog) return;
    let cancelled = false;

    Promise.all([fetchProducts(), fetchGiftBoxes(), fetchCategoriesFull()])
      .then(([products, giftBoxes, categories]) => {
        if (cancelled) return;
        const publicCategories = categories.filter((category) => !isHiddenShopCategory(category.slug));
        setCatalog({ products: products || [], giftBoxes, categories: publicCategories });
      });

    return () => {
      cancelled = true;
    };
  }, [open, catalog]);

  /* Fermer sur Escape */
  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const terms = getSearchTerms(query);
  const hasQuery = terms.length > 0;
  const resultsPath = `/shop?q=${encodeURIComponent(query.trim())}`;
  const categories = catalog?.categories ?? [];
  const categoryNames = new Map(categories.map(({ slug, name }) => [slug, name]));
  const matchedCategories = hasQuery ? [
    ...CATALOG_SECTIONS,
    ...categories.filter(({ slug }) => !CATALOG_SECTIONS.some((section) => section.slug === slug)),
  ].filter((category) => matchesCategory(category, terms)) : [];
  const matchedProducts = (catalog?.products ?? []).filter((product) =>
    !hasQuery || matchesProduct(product, terms, categoryNames.get(product.category_slug || product.category))
  );
  const matchedGiftBoxes = (catalog?.giftBoxes ?? []).filter((box) => !hasQuery || matchesGiftBox(box, terms));
  const products = [];
  const coffrets = [];

  for (const product of matchedProducts) {
    const isCoffret = productInCategory(product, COFFRETS_CATEGORY_SLUG);
    const results = isCoffret ? coffrets : products;
    const limit = isCoffret ? 4 : hasQuery ? 8 : 6;
    if (results.length >= limit) continue;
    const pricing = getProductPricing(product, promotions);
    results.push({
      path: `/product/${product.id}`,
      name: product.title,
      image: product.image || FALLBACK_PRODUCT_IMAGE,
      category: product.category_name || categoryNames.get(product.category_slug || product.category) || product.category,
      price: pricing.finalPrice,
      listPrice: pricing.listPrice,
    });
  }

  const giftBoxes = matchedGiftBoxes.slice(0, hasQuery ? 4 : 3).map((box) => {
    const pricing = getGiftBoxPricing(box.price, promotions);
    return {
      path: `/gift-boxes/${box.id}`,
      name: box.name,
      image: box.image,
      price: pricing.finalPrice,
      listPrice: pricing.listPrice,
    };
  });
  const hasResults = matchedCategories.length + products.length + coffrets.length + giftBoxes.length > 0;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60]"
            style={{ background: "rgba(8,6,2,0.88)", backdropFilter: "blur(8px)" }}
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 right-0 z-[61] max-h-[85vh] overflow-y-auto"
            style={{
              background: "linear-gradient(180deg, #1c160e 0%, #131108 100%)",
              borderBottom: "1px solid rgba(215,161,43,0.30)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.8)",
            }}
          >
            {/* Barre de recherche */}
            <div className="max-w-3xl mx-auto px-4 py-5">
              <form
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!hasQuery) return;
                  navigate(resultsPath);
                  onClose();
                }}
                className="flex items-center gap-3 rounded-2xl px-4 py-3"
                style={{ background: "rgba(255,255,255,0.06)", border: "1.5px solid rgba(215,161,43,0.35)" }}
              >
                <Search size={18} style={{ color: GOLD, flexShrink: 0 }} />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Produit, catégorie, box, coffret…"
                  aria-label="Rechercher dans le catalogue"
                  className="min-w-0 flex-1 bg-transparent outline-none text-sm font-medium placeholder-white/35"
                  style={{ color: "#f0ead8" }}
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche" className="transition-opacity hover:opacity-70">
                    <X size={16} style={{ color: "rgba(255,255,255,0.5)" }} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer la recherche"
                  className="ml-1 p-1 rounded-lg transition-colors"
                  style={{ color: "rgba(255,255,255,0.5)" }}
                >
                  <X size={18} />
                </button>
              </form>
            </div>

            {/* Résultats */}
            <div className="max-w-3xl mx-auto px-4 pb-8">
              {!catalog ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: `${GOLD} transparent transparent transparent` }} />
                  <span className="ml-3 text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>Chargement…</span>
                </div>
              ) : !hasResults && hasQuery ? (
                <p className="text-center py-12 text-sm" style={{ color: "rgba(255,255,255,0.45)" }}>
                  Aucun résultat pour "<span style={{ color: GOLD }}>{query}</span>"
                </p>
              ) : (
                <div className="space-y-6">

                  {matchedCategories.length > 0 && (
                    <section>
                      <h2 className="text-[9px] uppercase tracking-[0.25em] font-bold mb-3" style={{ color: GOLD }}>
                        Catégories
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {matchedCategories.map(({ slug, name, path, icon: Icon = LayoutGrid }) => (
                          <Link
                            key={slug}
                            to={path || `/shop?category=${encodeURIComponent(slug)}`}
                            onClick={onClose}
                            className={RESULT_LINK}
                          >
                            <Icon size={16} className="shrink-0 text-[#D7A12B]" />
                            <span className="min-w-0 text-[11px] font-bold text-[#F3CF5C]">{name}</span>
                            <ArrowRight size={13} className="ml-auto shrink-0 text-[#D7A12B]" />
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}

                  <SearchItems title="Box cadeaux" items={giftBoxes} icon={Gift} onClose={onClose} />
                  <SearchItems title="Coffrets" items={coffrets} icon={Package} onClose={onClose} />
                  <SearchItems title="Produits" items={products} icon={Package} onClose={onClose} />

                  {hasQuery && (products.length > 0 || coffrets.length > 0 || giftBoxes.length > 0) && (
                    <Link
                      to={resultsPath}
                      onClick={onClose}
                      className="inline-flex items-center gap-2 rounded-full border border-[#D7A12B]/30 bg-[#D7A12B]/[0.12] px-4 py-2 text-[10px] uppercase tracking-[0.18em] font-bold text-[#D7A12B]"
                    >
                      Tous les résultats <ArrowRight size={12} />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
