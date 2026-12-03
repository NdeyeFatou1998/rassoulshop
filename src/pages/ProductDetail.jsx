/**
 * Page ProductDetail — Fiche produit premium
 *
 * - Grande image encadrée (cadre doré + glow + zoom léger)
 * - Colonne d'infos collante sur desktop
 * - Prix soigné (dégradé or), promo, variantes, quantité + CTA
 * - Rangée de garanties (livraison, paiement, emballage)
 * - Animation fly-to-cart conservée + produits similaires
 */

import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star, Minus, Plus, ShoppingCart, ArrowLeft, Check,
  Truck, Gift, ChevronLeft, ChevronRight,
} from "lucide-react";
import { fetchProducts, fetchProductById } from "../services/api";
import { useCart } from "../context/CartContext";
import ProductCard from "../components/ui/ProductCard";
import MobilePaymentMethods from "../components/ui/MobilePaymentMethods";
import { isVipProduct } from "../constants/categories";
import { buildSelectedVariantsList } from "../utils/variants";
import { scrollToTopNow } from "../utils/scroll";
import { usePromotions } from "../context/PromotionsContext";
import { getPromoPercent, getProductPriceInputs, computePromoPrice } from "../utils/pricing";

const GOLD = "#D7A12B";
const FALLBACK_IMG = "/assets/images/WhatsApp Image 2026-03-24 at 01.34.16.jpeg";

export default function ProductDetail() {
  const { id } = useParams();
  const promotions = usePromotions();
  const [product, setProduct] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState({});
  const [added, setAdded] = useState(false);
  const [personalizationText, setPersonalizationText] = useState("");
  const [wantPersonalization, setWantPersonalization] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [slideDir, setSlideDir] = useState(0);
  const { addToCart, flyTargetRef } = useCart();
  const imgRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setLoadError(false);
    setProduct(null);
    setSimilar([]);
    setQuantity(1);
    setAdded(false);
    setPersonalizationText("");
    setWantPersonalization(false);
    setSelectedVariants({});
    setGalleryIndex(0);
    setSlideDir(0);
    scrollToTopNow();

    async function loadProduct() {
      let detail;
      try {
        detail = await fetchProductById(id, { signal });
      } catch {
        if (signal.aborted) return;
        setLoadError(true);
      }

      if (signal.aborted) return;
      const found = detail?.product || null;
      setProduct(found);
      setLoading(false);
      if (!found) return;

      const products = await fetchProducts();
      if (signal.aborted) return;
      const otherProducts = products.filter((item) => item.id !== found.id);
      const sameCategory = otherProducts.filter((item) => item.category === found.category);
      setSimilar((sameCategory.length > 0 ? sameCategory : otherProducts).slice(0, 4));
    }

    loadProduct();
    return () => controller.abort();
  }, [id, loadAttempt]);

  const gallerySlides = useMemo(() => {
    if (!product) return [];
    const slides = [
      {
        key: "main",
        src: product.image || FALLBACK_IMG,
        label: "Produit",
        typeId: null,
        option: null,
      },
    ];
    for (const type of product.variant_types || []) {
      for (const opt of type.options || []) {
        if (!opt?.image) continue;
        slides.push({
          key: `v-${type.id}-${opt.id}`,
          src: opt.image,
          label: opt.name,
          typeId: type.id,
          option: opt,
        });
      }
    }
    return slides;
  }, [product]);

  const canSwipe = gallerySlides.length > 1;
  const currentSlide = gallerySlides[galleryIndex] || gallerySlides[0];

  function goToSlide(nextIndex, dir = 0) {
    if (!gallerySlides.length) return;
    const len = gallerySlides.length;
    const idx = ((nextIndex % len) + len) % len;
    setSlideDir(dir);
    setGalleryIndex(idx);
    const slide = gallerySlides[idx];
    if (slide?.typeId && slide.option) {
      setSelectedVariants((prev) => ({
        ...prev,
        [slide.typeId]: {
          id: slide.option.id,
          name: slide.option.name,
          price_modifier: slide.option.price_modifier || 0,
        },
      }));
    }
  }

  function selectVariantOption(type, opt) {
    const isSelected = selectedVariants[type.id]?.id === opt.id;
    setSelectedVariants((prev) => ({
      ...prev,
      [type.id]: isSelected
        ? undefined
        : { id: opt.id, name: opt.name, price_modifier: opt.price_modifier || 0 },
    }));
    if (!isSelected && opt.image) {
      const idx = gallerySlides.findIndex(
        (s) => s.typeId === type.id && s.option?.id === opt.id
      );
      if (idx >= 0) {
        setSlideDir(idx > galleryIndex ? 1 : -1);
        setGalleryIndex(idx);
      }
    } else if (isSelected) {
      setSlideDir(-1);
      setGalleryIndex(0);
    }
  }

  function handleAddToCart() {
    if (!product) return;

    const displaySrc = currentSlide?.src || product.image || FALLBACK_IMG;

    if (imgRef.current && flyTargetRef.current) {
      const imgRect = imgRef.current.getBoundingClientRect();
      const cartRect = flyTargetRef.current.getBoundingClientRect();
      const flyEl = document.createElement("div");
      flyEl.style.cssText = `
        position: fixed;
        top: ${imgRect.top + imgRect.height * 0.3}px;
        left: ${imgRect.left + imgRect.width * 0.3}px;
        width: ${Math.min(imgRect.width * 0.4, 120)}px;
        height: ${Math.min(imgRect.width * 0.4, 120)}px;
        border-radius: 50%;
        overflow: hidden;
        z-index: 9999;
        pointer-events: none;
        box-shadow: 0 8px 32px rgba(201,169,110,0.5);
        transition: all 0.65s cubic-bezier(0.32, 0, 0.07, 1);
      `;
      const flyImg = document.createElement("img");
      flyImg.src = displaySrc;
      flyImg.style.cssText = "width:100%;height:100%;object-fit:cover;";
      flyEl.appendChild(flyImg);
      document.body.appendChild(flyEl);
      flyEl.offsetHeight;
      flyEl.style.top = `${cartRect.top + cartRect.height / 2 - 16}px`;
      flyEl.style.left = `${cartRect.left + cartRect.width / 2 - 16}px`;
      flyEl.style.width = "32px";
      flyEl.style.height = "32px";
      flyEl.style.opacity = "0";
      setTimeout(() => flyEl.remove(), 700);
    }

    const variantsExtra = Object.values(selectedVariants).reduce(
      (acc, v) => acc + (v?.price_modifier || 0),
      0
    );
    /* Prix normal mémorisé : la remise globale est recalculée dans le panier */
    const priceInputs = getProductPriceInputs(product, {
      personalized: wantPersonalization,
      variantsExtra,
    });
    const variants = buildSelectedVariantsList(product, selectedVariants);
    const cartImage =
      currentSlide?.typeId && currentSlide?.src
        ? currentSlide.src
        : product.image;
    addToCart(
      {
        ...product,
        image: cartImage || product.image,
        _cartListPrice: priceInputs.listPrice,
        _cartOwnPrice: priceInputs.ownPrice,
        _cartPersonalized: priceInputs.personalized,
      },
      quantity,
      wantPersonalization
        ? personalizationText.trim() || "Personnalisation demandée"
        : null,
      variants
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
  };
  const fadeUp = {
    hidden: { opacity: 0, y: 18 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } },
  };

  const slideVariants = {
    enter: (dir) => ({ x: dir >= 0 ? 80 : -80, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir) => ({ x: dir >= 0 ? -80 : 80, opacity: 0 }),
  };

  /* ---- Loader ---- */
  if (loading) {
    return (
      <section className="max-w-6xl mx-auto px-4 md:px-8 pt-24 md:pt-32 pb-16">
        <p className="mb-5 text-sm text-neutral-600" role="status">Chargement du produit…</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-14">
          <div className="aspect-[4/5] rounded-3xl shimmer" />
          <div className="space-y-4 py-6">
            <div className="h-3 w-24 shimmer rounded-full" />
            <div className="h-9 w-3/4 shimmer rounded-full" />
            <div className="h-6 w-44 shimmer rounded-full" />
            <div className="h-3 w-full shimmer rounded-full mt-6" />
            <div className="h-3 w-5/6 shimmer rounded-full" />
            <div className="h-14 w-full shimmer rounded-full mt-8" />
          </div>
        </div>
      </section>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
        <ShoppingCart size={40} className="text-neutral-200" />
        {loadError ? (
          <>
            <p className="text-neutral-600 text-sm" role="alert">Impossible de charger ce produit.</p>
            <button
              type="button"
              onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              className="rounded-full bg-[#D7A12B] px-5 py-2.5 text-sm font-semibold text-[#0a0a0a]"
            >
              Réessayer
            </button>
          </>
        ) : (
          <p className="text-neutral-500 text-sm">Produit introuvable</p>
        )}
        <Link to="/shop" className="text-gold text-sm underline hover:text-gold-light transition-colors">
          Retour à la boutique
        </Link>
      </div>
    );
  }

  const personalizationPrice = Number(product.personalization_price);
  const hasPersonalizationPrice =
    product.is_personalizable &&
    Number.isFinite(personalizationPrice) &&
    personalizationPrice > 0;
  const variantsExtra = Object.values(selectedVariants).reduce(
    (acc, v) => acc + (v?.price_modifier || 0),
    0
  );
  const pricing = computePromoPrice(
    getProductPriceInputs(product, { personalized: wantPersonalization, variantsExtra }),
    promotions
  );
  const finalPrice = pricing.finalPrice;
  const personalizedPercent = product.is_personalizable ? getPromoPercent(promotions, true) : 0;
  const showRating = product.rating && Number(product.rating) > 0;

  return (
    <div className="relative overflow-hidden">
      {/* Halo doré décoratif en haut */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[680px] rounded-full opacity-[0.10] blur-[120px]"
        style={{ background: "radial-gradient(circle, #D7A12B 0%, transparent 70%)" }}
      />

      <section className="relative max-w-6xl mx-auto px-4 md:px-8 pt-24 md:pt-32 pb-12 md:pb-16">
        {/* Breadcrumb */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-neutral-500 hover:text-[#0a0a0a] text-[11px] uppercase tracking-[0.18em] mb-7 md:mb-10 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Boutique</span>
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-14 lg:gap-20 items-start">
          {/* ---- Image / carrousel variantes ---- */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="relative md:sticky md:top-28"
          >
            <div
              className="relative rounded-[28px] p-[1.5px]"
              style={{
                background:
                  "linear-gradient(150deg, rgba(200,168,75,0.7) 0%, rgba(200,168,75,0.12) 40%, rgba(200,168,75,0.12) 60%, rgba(200,168,75,0.6) 100%)",
                boxShadow: "0 24px 60px -24px rgba(0,0,0,0.85)",
              }}
            >
              <div
                ref={imgRef}
                className="group relative rounded-[26px] overflow-hidden aspect-[4/5] bg-neutral-100 touch-pan-y"
              >
                <AnimatePresence initial={false} custom={slideDir} mode="popLayout">
                  <motion.img
                    key={currentSlide?.key || "main"}
                    src={currentSlide?.src || FALLBACK_IMG}
                    alt={currentSlide?.label || product.title}
                    custom={slideDir}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
                    drag={canSwipe ? "x" : false}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.18}
                    onDragEnd={(_, info) => {
                      const offset = info.offset.x;
                      const velocity = info.velocity.x;
                      if (offset < -60 || velocity < -400) goToSlide(galleryIndex + 1, 1);
                      else if (offset > 60 || velocity > 400) goToSlide(galleryIndex - 1, -1);
                    }}
                    className="absolute inset-0 w-full h-full object-cover cursor-grab active:cursor-grabbing"
                  />
                </AnimatePresence>

                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

                {/* Étiquette variante / produit */}
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 pointer-events-none">
                  {canSwipe ? (
                    <span
                      className="inline-flex max-w-[75%] px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] uppercase tracking-[0.14em] font-bold shadow-lg truncate"
                      style={{ background: "rgba(12,10,7,0.72)", color: GOLD, border: `1px solid ${GOLD}` }}
                    >
                      {currentSlide?.label || "Produit"}
                    </span>
                  ) : (
                    <span />
                  )}
                  {canSwipe && (
                    <span className="text-[10px] text-white/80 font-medium tabular-nums bg-black/40 px-2 py-1 rounded-full backdrop-blur-sm">
                      {galleryIndex + 1}/{gallerySlides.length}
                    </span>
                  )}
                </div>

                {/* Flèches desktop */}
                {canSwipe && (
                  <>
                    <button
                      type="button"
                      aria-label="Image précédente"
                      onClick={() => goToSlide(galleryIndex - 1, -1)}
                      className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full items-center justify-center bg-black/45 text-white hover:bg-black/65 transition-colors"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      aria-label="Image suivante"
                      onClick={() => goToSlide(galleryIndex + 1, 1)}
                      className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full items-center justify-center bg-black/45 text-white hover:bg-black/65 transition-colors"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </>
                )}

                {/* Badges */}
                <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none">
                  {product.badge && (
                    <span
                      className="px-3 py-1.5 text-[9px] uppercase tracking-[0.16em] font-bold rounded-full shadow-lg"
                      style={{ background: GOLD, color: "#0c0a07" }}
                    >
                      {product.badge}
                    </span>
                  )}
                  {isVipProduct(product) && (
                    <span
                      className="px-3 py-1.5 text-[9px] uppercase tracking-[0.16em] font-bold rounded-full backdrop-blur-sm"
                      style={{ background: "rgba(0,0,0,0.55)", color: GOLD, border: `1px solid ${GOLD}` }}
                    >
                      ★ VIP
                    </span>
                  )}
                </div>
                {pricing.hasDiscount && (
                  <span className="absolute top-4 right-4 text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-500 text-white shadow-lg">
                    -{pricing.discountPercent}%
                  </span>
                )}
              </div>
            </div>

            {/* Pastilles */}
            {canSwipe && (
              <div className="flex items-center justify-center gap-1.5 mt-3">
                {gallerySlides.map((slide, i) => (
                  <button
                    key={slide.key}
                    type="button"
                    aria-label={`Voir ${slide.label}`}
                    onClick={() => goToSlide(i, i > galleryIndex ? 1 : -1)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === galleryIndex ? "w-6 bg-[#D7A12B]" : "w-1.5 bg-black/20 hover:bg-black/35"
                    }`}
                  />
                ))}
              </div>
            )}
          </motion.div>

          {/* ---- Infos ---- */}
          <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col">
            {/* Catégorie */}
            <motion.div variants={fadeUp} className="flex items-center gap-3 mb-4">
              <div className="w-8 h-px" style={{ background: GOLD }} />
              <span className="text-[10px] md:text-[11px] uppercase tracking-[0.28em] font-semibold" style={{ color: GOLD }}>
                {product.category_name || product.category}
              </span>
            </motion.div>

            {/* Titre */}
            <motion.h1
              variants={fadeUp}
              className="font-serif text-3xl md:text-4xl lg:text-[2.9rem] text-[#0a0a0a] leading-[1.12] mb-4"
            >
              {product.title}
            </motion.h1>

            {/* Note */}
            {showRating && (
              <motion.div variants={fadeUp} className="flex items-center gap-2 mb-5">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      className={i < Math.round(product.rating) ? "text-gold fill-gold" : "text-neutral-200"}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-neutral-500">{product.rating}</span>
              </motion.div>
            )}

            {/* Prix */}
            <motion.div variants={fadeUp} className="flex items-baseline flex-wrap gap-3 mb-6">
              <p className="text-3xl md:text-4xl font-bold text-gradient-gold leading-none">
                {finalPrice.toLocaleString("fr-FR")}
                <span className="text-base font-semibold text-neutral-400 ml-1.5">FCFA</span>
              </p>
              {pricing.hasDiscount && (
                <>
                  <span className="text-sm text-neutral-400 line-through">
                    {pricing.listPrice.toLocaleString("fr-FR")} FCFA
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white">
                    -{pricing.discountPercent}%
                  </span>
                </>
              )}
            </motion.div>

            {/* Description */}
            {product.description && (
              <motion.p variants={fadeUp} className="text-[14px] md:text-[15px] text-neutral-600 leading-relaxed mb-7 max-w-lg">
                {product.description}
              </motion.p>
            )}

            {/* Variantes */}
            {product.variant_types && product.variant_types.length > 0 && (
              <motion.div variants={fadeUp} className="space-y-5 mb-7">
                {product.variant_types.map((type) => (
                  <div key={type.id}>
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-neutral-600 font-semibold">
                        {type.name}
                      </span>
                      {selectedVariants[type.id] && (
                        <span className="text-[10px] text-gold font-medium">
                          — {selectedVariants[type.id].name}
                          {selectedVariants[type.id].price_modifier > 0 && (
                            <span className="text-neutral-300 ml-1">
                              +{selectedVariants[type.id].price_modifier.toLocaleString("fr-FR")} FCFA
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {type.options.map((opt) => {
                        const isSelected = selectedVariants[type.id]?.id === opt.id;
                        return opt.image ? (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectVariantOption(type, opt)}
                            className="flex flex-col items-center gap-1.5 group"
                          >
                            <div
                              className={`relative w-12 h-12 rounded-xl overflow-hidden border-2 transition-all duration-200 ${
                                isSelected
                                  ? "border-gold scale-105 shadow-[0_0_12px_rgba(215,161,43,0.4)]"
                                  : "border-white/10 group-hover:border-white/30"
                              }`}
                            >
                              <img src={opt.image} alt={opt.name} className="w-full h-full object-cover" />
                              {isSelected && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                  <Check size={14} className="text-white drop-shadow" strokeWidth={3} />
                                </div>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-medium transition-colors duration-200 ${
                                isSelected ? "text-gold" : "text-neutral-400 group-hover:text-neutral-600"
                              }`}
                            >
                              {opt.name}
                            </span>
                          </button>
                        ) : (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectVariantOption(type, opt)}
                            className={`px-4 py-2 rounded-full text-[11px] font-medium border transition-all duration-200 ${
                              isSelected
                                ? "border-gold bg-gold/10 text-gold shadow-[0_0_10px_rgba(215,161,43,0.2)]"
                                : "border-black/[0.12] text-neutral-600 hover:border-black/30 hover:text-[#0a0a0a]"
                            }`}
                          >
                            {opt.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </motion.div>
            )}

            <motion.div variants={fadeUp} className="h-px bg-white/[0.08] mb-6" />

            {product.is_personalizable && (
              <motion.div variants={fadeUp} className="mb-6 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={wantPersonalization}
                    onChange={(e) => {
                      setWantPersonalization(e.target.checked);
                      if (!e.target.checked) setPersonalizationText("");
                    }}
                    className="w-4 h-4 accent-[#D7A12B]"
                  />
                  <span className="text-sm font-medium text-[#0a0a0a]">
                    Je souhaite personnaliser ce produit
                  </span>
                  {personalizedPercent > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white whitespace-nowrap">
                      -{personalizedPercent}% personnalisé
                    </span>
                  )}
                </label>

                {wantPersonalization && (
                  <div className="space-y-3 pl-1">
                    <textarea
                      id="personalization-text"
                      value={personalizationText}
                      onChange={(e) => setPersonalizationText(e.target.value)}
                      rows={3}
                      placeholder="Ex. : Prénom à graver, message à broder, texte à imprimer…"
                      className="w-full px-4 py-3 rounded-xl border border-black/[0.12] bg-white text-[#0a0a0a] text-sm placeholder-neutral-400 focus:outline-none focus:border-[#D7A12B] transition-colors resize-none"
                    />
                    {(hasPersonalizationPrice || pricing.hasDiscount) && (
                      <p className="text-sm text-neutral-600 leading-relaxed">
                        Avec la personnalisation, le prix de l&apos;article est de{" "}
                        {pricing.hasDiscount && (
                          <span className="line-through text-neutral-400 mr-1">
                            {pricing.listPrice.toLocaleString("fr-FR")} FCFA
                          </span>
                        )}
                        <span className="text-gradient-gold font-bold">
                          {finalPrice.toLocaleString("fr-FR")} FCFA
                        </span>
                        {variantsExtra > 0 && " (options comprises)"}
                        {pricing.hasDiscount && ` — remise de ${pricing.discountPercent} %`}
                        .
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* Quantité + Ajouter */}
            <motion.div variants={fadeUp} className="flex items-stretch gap-3 mb-7">
              <div className="flex items-center rounded-full border border-white/[0.15] bg-white/[0.03]">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-12 h-12 flex items-center justify-center text-cream/55 hover:text-[#0a0a0a] active:scale-90 transition-all"
                  aria-label="Diminuer"
                >
                  <Minus size={15} />
                </button>
                <motion.span
                  key={quantity}
                  initial={{ scale: 1.3 }}
                  animate={{ scale: 1 }}
                  className="w-9 text-center text-sm font-semibold text-cream"
                >
                  {quantity}
                </motion.span>
                <button
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-12 h-12 flex items-center justify-center text-cream/55 hover:text-[#0a0a0a] active:scale-90 transition-all"
                  aria-label="Augmenter"
                >
                  <Plus size={15} />
                </button>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleAddToCart}
                className={`flex-1 flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full text-[11px] md:text-[12px] uppercase tracking-[0.18em] font-bold transition-all duration-300 ${
                  added
                    ? "bg-green-500 text-white shadow-[0_0_24px_rgba(34,197,94,0.35)]"
                    : "text-noir-900 shadow-[0_8px_24px_-6px_rgba(200,168,75,0.6)] hover:shadow-[0_10px_30px_-6px_rgba(200,168,75,0.8)]"
                }`}
                style={added ? undefined : { background: "linear-gradient(100deg, #D7A12B 0%, #FCE9A8 50%, #E0A92A 100%)" }}
              >
                {added ? <Check size={16} strokeWidth={3} /> : <ShoppingCart size={16} />}
                {added ? "Ajouté au panier" : "Ajouter au panier"}
              </motion.button>
            </motion.div>

            {/* Garanties */}
            <motion.div variants={fadeUp} className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col items-center text-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-2 py-3.5">
                <Truck size={18} style={{ color: GOLD }} strokeWidth={1.6} />
                <span className="text-[9.5px] md:text-[10px] uppercase tracking-[0.1em] text-neutral-500 leading-tight">
                  Livraison soignée
                </span>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-2 py-3.5">
                <MobilePaymentMethods />
              </div>
              <div className="flex flex-col items-center text-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-2 py-3.5">
                <Gift size={18} style={{ color: GOLD }} strokeWidth={1.6} />
                <span className="text-[9.5px] md:text-[10px] uppercase tracking-[0.1em] text-neutral-500 leading-tight">
                  Emballage offert
                </span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Produits similaires */}
      {similar.length > 0 && (
        <section className="relative max-w-6xl mx-auto px-4 md:px-8 pb-16 md:pb-24">
          <div className="flex items-center gap-3 mb-7 md:mb-9">
            <div className="w-8 h-px" style={{ background: GOLD }} />
            <span className="text-[10px] md:text-[11px] uppercase tracking-[0.28em] font-semibold" style={{ color: GOLD }}>
              Vous aimerez aussi
            </span>
          </div>
          <div className="product-grid">
            {similar.slice(0, 4).map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} lightBackground premium />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
