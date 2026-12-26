/**
 * Page Cart - Panier d'achat premium v2
 * 
 * Design amélioré :
 * - Animations staggered sur les articles
 * - Compteur animé (scale bounce sur le chiffre)
 * - Suppression avec slide-out à gauche
 * - Résumé sticky avec glow sur le bouton acheter
 * - Badges de confiance (livraison, paiement)
 * - Layout mobile optimisé (résumé en bas)
 * - Panier vide avec illustration animée
 */

import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Minus, Plus, Trash2, ShoppingCart, ArrowLeft, Truck, Shield } from "lucide-react";
import { useCart } from "../context/CartContext";
import { getCartLinePricing, isCashOnDeliveryAvailable } from "../utils/pricing";
import { usePromotions } from "../context/PromotionsContext";
import OrangeMoneyLogo from "../components/ui/OrangeMoneyLogo";
import WaveLogo from "../components/ui/WaveLogo";
import { formatVariantsLabel } from "../utils/cartLine";
import { fetchDeliveryZones, formatFcfa, getMinDeliveryPrice } from "../utils/delivery";

export default function Cart() {
  const { cart, cartTotal, cartCount, updateQuantity, removeFromCart, clearCart } = useCart();
  const promotions = usePromotions();
  const navigate = useNavigate();
  /* Le prix de livraison dépend du lieu, choisi à l'étape suivante */
  const [minDeliveryPrice, setMinDeliveryPrice] = useState(null);

  useEffect(() => {
    fetchDeliveryZones()
      .then((zones) => setMinDeliveryPrice(getMinDeliveryPrice(zones)))
      .catch(() => {});
  }, []);

  return (
    <section className="w-full px-4 md:px-8 lg:px-12 pt-24 md:pt-32 pb-32">
      {/* Breadcrumb retour */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 text-muted hover:text-[#0a0a0a] text-xs uppercase tracking-[0.1em] mb-6 md:mb-8 transition-colors btn-press"
        >
          <ArrowLeft size={14} />
          <span>Continuer mes achats</span>
        </Link>
      </motion.div>

      {/* Titre animé */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="w-6 md:w-8 h-px bg-gold" />
          <span className="text-[10px] md:text-[11px] uppercase tracking-[0.25em] text-gold font-semibold">
            Mon panier
          </span>
        </div>
        <h1 className="font-serif text-2xl md:text-4xl text-cream mb-8 md:mb-10">
          Panier <span className="text-muted font-normal text-lg md:text-2xl">({cartCount})</span>
        </h1>
      </motion.div>

      {/* ---- Panier vide ---- */}
      {cart.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center justify-center py-16 md:py-24 gap-5"
        >
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <ShoppingCart size={44} className="text-muted/20" />
          </motion.div>
          <p className="text-muted text-sm">Votre panier est vide</p>
          <Link
            to="/shop"
            className="px-7 py-3 text-[10px] md:text-[11px] uppercase tracking-[0.2em] font-bold bg-gold text-noir-900 rounded-full glow-gold glow-gold-hover transition-all duration-400 btn-press"
          >
            Découvrir la collection
          </Link>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
          {/* ---- Liste des articles ---- */}
          <div className="lg:col-span-2 space-y-3">
            <AnimatePresence>
              {cart.map((item, i) => {
                const pricing = getCartLinePricing(item, promotions);
                return (
                <motion.div
                  key={item.lineKey || item.product.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -80, transition: { duration: 0.3 } }}
                  transition={{ delay: i * 0.05 }}
                  className="flex gap-3 md:gap-5 p-3 md:p-4 rounded-2xl premium-card border border-gold/[0.12] hover:border-gold/35 transition-all duration-300"
                >
                  {/* Image miniature cliquable */}
                  <Link
                    to={`/product/${item.product.id}`}
                    className="flex-shrink-0 w-[72px] h-[90px] md:w-24 md:h-[120px] rounded-xl overflow-hidden bg-neutral-100"
                  >
                    <img
                      src={
                        item.product.image ||
                        "/assets/images/WhatsApp Image 2026-03-24 at 01.34.16.jpeg"
                      }
                      alt={item.product.title}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </Link>

                  {/* Infos article */}
                  <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
                    <div>
                      {/* Catégorie micro-label */}
                      <p className="text-[8px] md:text-[9px] uppercase tracking-[0.15em] text-gold font-bold mb-0.5">
                        {item.product.category}
                      </p>
                      {/* Titre */}
                      <Link
                        to={`/product/${item.product.id}`}
                        className="font-serif text-[13px] md:text-sm text-gold font-bold hover:text-gold-light transition-colors line-clamp-1"
                      >
                        {item.product.title}
                      </Link>
                      {item.product.isGiftBox && item.product.description && (
                        <p className="text-[10px] text-neutral-500 mt-1 line-clamp-4">
                          {item.product.description}
                        </p>
                      )}
                      {item.personalization && (
                        <p className="text-[10px] text-neutral-500 mt-1 line-clamp-2">
                          Personnalisation : « {item.personalization} »
                        </p>
                      )}
                      {formatVariantsLabel(item.variants) && (
                        <p className="text-[10px] text-[#D7A12B] mt-1 line-clamp-2">
                          {formatVariantsLabel(item.variants)}
                        </p>
                      )}
                      {/* Prix unitaire */}
                      <p className="text-[11px] text-neutral-600 mt-0.5">
                        {pricing.finalPrice.toLocaleString("fr-FR")} FCFA
                        {pricing.hasDiscount && (
                          <>
                            <span className="ml-1.5 line-through text-neutral-400">
                              {pricing.listPrice.toLocaleString("fr-FR")}
                            </span>
                            <span className="ml-1.5 text-[9px] font-bold text-red-500">
                              -{pricing.discountPercent}%
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {/* Compteur + sous-total */}
                    <div className="flex items-center justify-between mt-2">
                      {/* Compteur +/- */}
                      <div className="flex items-center border border-gold/[0.15] rounded-full">
                        <button
                          onClick={() =>
                            updateQuantity(
                              item.lineKey || String(item.product.id),
                              item.quantity - 1
                            )
                          }
                          className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center text-neutral-600 hover:text-[#0a0a0a] active:scale-90 transition-all"
                        >
                          <Minus size={11} />
                        </button>
                        <motion.span
                          key={item.quantity}
                          initial={{ scale: 1.4 }}
                          animate={{ scale: 1 }}
                          className="w-7 md:w-8 text-center text-[11px] font-semibold text-cream"
                        >
                          {item.quantity}
                        </motion.span>
                        <button
                          onClick={() =>
                            updateQuantity(
                              item.lineKey || String(item.product.id),
                              item.quantity + 1
                            )
                          }
                          className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center text-neutral-600 hover:text-[#0a0a0a] active:scale-90 transition-all"
                        >
                          <Plus size={11} />
                        </button>
                      </div>

                      {/* Sous-total ligne */}
                      <span className="text-[12px] md:text-sm font-bold text-cream">
                        {(pricing.finalPrice * item.quantity).toLocaleString("fr-FR")} <span className="text-[8px] md:text-[9px] text-muted font-normal">FCFA</span>
                      </span>
                    </div>
                  </div>

                  {/* Bouton supprimer */}
                  <button
                    onClick={() =>
                      removeFromCart(item.lineKey || String(item.product.id))
                    }
                    className="flex-shrink-0 self-start p-1.5 md:p-2 text-neutral-500 hover:text-red-400 active:scale-90 transition-all"
                    aria-label="Supprimer"
                  >
                    <Trash2 size={14} />
                  </button>
                </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {/* ---- Résumé commande (sidebar) ---- */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-1"
          >
            <div className="sticky top-28 rounded-2xl premium-card border border-gold/[0.12] p-5 md:p-7">
              <h3 className="font-serif text-base md:text-lg text-cream mb-5">Résumé</h3>

              {/* Lignes de détail */}
              <div className="space-y-2.5 mb-5 pb-5 border-b border-gold/[0.12]">
                <div className="flex justify-between text-[12px] md:text-sm">
                  <span className="text-muted">Sous-total</span>
                  <span className="text-cream">{cartTotal.toLocaleString("fr-FR")} FCFA</span>
                </div>
                <div className="flex justify-between gap-3 text-[12px] md:text-sm">
                  <span className="text-muted">Livraison</span>
                  <span className="text-cream text-right">
                    Selon votre lieu
                    {minDeliveryPrice != null && (
                      <span className="block text-[10px] md:text-[11px] text-muted">
                        dès {formatFcfa(minDeliveryPrice)}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Total avec gradient doré */}
              <div className="flex justify-between items-center mb-6">
                <span className="text-[12px] md:text-sm font-semibold text-cream">
                  Total
                  <span className="block text-[10px] font-normal text-muted">hors livraison</span>
                </span>
                <span className="text-lg md:text-xl font-serif font-bold text-gradient-gold">
                  {cartTotal.toLocaleString("fr-FR")} FCFA
                </span>
              </div>

              {/* Bouton commander */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate("/checkout")}
                className="w-full py-3.5 rounded-full bg-gold text-noir-900 text-[11px] uppercase tracking-[0.2em] font-bold glow-gold glow-gold-hover transition-all duration-400 btn-press"
              >
                Commander maintenant
              </motion.button>

              {/* Vider le panier */}
              <button
                onClick={clearCart}
                className="w-full mt-2.5 py-2.5 rounded-full border border-gold/[0.15] text-muted/60 text-[10px] uppercase tracking-[0.15em] hover:border-red-400/20 hover:text-red-400 transition-all duration-300 btn-press"
              >
                Vider le panier
              </button>

              {/* Badges de confiance */}
              <div className="mt-5 pt-4 border-t border-gold/[0.12] space-y-2">
                <div className="flex items-center gap-2 text-[10px] text-muted/50">
                  <Truck size={12} /> <span>Livraison rapide entre 2h et 4h</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted/50">
                  <Shield size={12} /> <span>Paiement sécurisé</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted/50">
                  <OrangeMoneyLogo className="h-6 w-auto" />
                  <WaveLogo className="h-5" />
                  <span>
                    {isCashOnDeliveryAvailable(promotions)
                      ? "Orange Money, Wave ou paiement à la livraison"
                      : "Orange Money ou Wave"}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </section>
  );
}
