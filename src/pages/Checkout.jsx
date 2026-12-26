/**
 * Page Checkout — Passer une commande (thème premium clair)
 */

import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Truck, Phone, MapPin, User, Mail, CheckCircle, ShoppingBag } from "lucide-react";
import { useCart, markPendingPayment } from "../context/CartContext";
import { getCartLinePricing, isCashOnDeliveryAvailable } from "../utils/pricing";
import { usePromotions } from "../context/PromotionsContext";
import OrangeMoneyLogo from "../components/ui/OrangeMoneyLogo";
import WaveLogo from "../components/ui/WaveLogo";
import { formatVariantsLabel } from "../utils/cartLine";
import {
  fetchDeliveryZones,
  findDeliveryLocation,
  formatFcfa,
  loadSavedDeliveryLocation,
  saveDeliveryLocation,
} from "../utils/delivery";
import DeliveryLocationPicker from "../components/ui/DeliveryLocationPicker";

const PAYMENT_REF_KEY = "rassoul_payment_order_ref";

/* Lien privé /checkout?om_test=<clé> : essaie le nouveau paiement Orange Money avant de l'ouvrir à tous */
function getOrangeTestKey() {
  return new URLSearchParams(window.location.search).get("om_test") || undefined;
}

const inputCls =
  "w-full px-4 py-3 premium-input rounded-xl text-sm text-[#0a0a0a] placeholder-neutral-400 focus:border-[#D7A12B]/60 focus:outline-none transition-colors";
const labelCls =
  "block text-[10px] uppercase tracking-[0.18em] text-neutral-600 font-semibold mb-1.5";

export default function Checkout() {
  const { cart, cartTotal, applyNewPrices, clearCart } = useCart();
  const promotions = usePromotions();
  /* Paiement à la livraison masqué pendant une promotion (revient à sa fin) */
  const codAvailable = isCashOnDeliveryAvailable(promotions);

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "", address: "", notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [orderReference, setOrderReference] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("orange_money");
  const [omReady, setOmReady] = useState(true);
  const [waveReady, setWaveReady] = useState(true);
  const [zones, setZones] = useState(null);
  const [zonesError, setZonesError] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState(() => loadSavedDeliveryLocation());

  const selectedLocation = findDeliveryLocation(zones, deliveryLocation);
  const deliveryPrice = selectedLocation ? selectedLocation.price : null;
  const grandTotal = cartTotal + (deliveryPrice || 0);

  function loadZones() {
    setZonesError(false);
    fetchDeliveryZones()
      .then(setZones)
      .catch(() => setZonesError(true));
  }

  useEffect(loadZones, []);

  function handleLocationChange(location) {
    setDeliveryLocation(location);
    saveDeliveryLocation(location);
    setError("");
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/payments/orange-money/ready").then((r) => r.json()).catch(() => ({ success: false })),
      fetch("/api/payments/wave/ready").then((r) => r.json()).catch(() => ({ success: false })),
    ]).then(([om, wv]) => {
      const omOk = Boolean(om.success && om.ready && om.canInitPayment);
      const waveOk = Boolean(wv.success && wv.ready && wv.canInitPayment);
      setOmReady(omOk);
      setWaveReady(waveOk);
      if (!omOk && waveOk) setPaymentMethod("wave");
      else if (!omOk && !waveOk) setPaymentMethod("cash_on_delivery");
    });
  }, []);

  /* Promotion active : basculer sur un paiement mobile disponible */
  useEffect(() => {
    if (codAvailable || paymentMethod !== "cash_on_delivery") return;
    if (omReady) setPaymentMethod("orange_money");
    else if (waveReady) setPaymentMethod("wave");
  }, [codAvailable, paymentMethod, omReady, waveReady]);

  /* Retour arrière depuis Wave / Orange Money : la page est restaurée telle
     qu'elle était au moment de la redirection (bouton « en cours »). On la débloque. */
  useEffect(() => {
    function handlePageShow(event) {
      if (event.persisted) {
        setSubmitting(false);
        setError("");
      }
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    if (success) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [success]);

  /* Le message est sous le formulaire : l'amener à l'écran, sinon le client ne le voit pas */
  const errorRef = useRef(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  function field(key) {
    return {
      value: form[key],
      onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
    };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (cart.length === 0) {
      setError("Votre panier est vide.");
      return;
    }
    if (!selectedLocation) {
      setError("Choisissez votre lieu de livraison pour connaître le prix de livraison.");
      return;
    }
    if (paymentMethod === "cash_on_delivery" && !codAvailable) {
      setError("Le paiement à la livraison est indisponible pendant la promotion. Choisissez Orange Money ou Wave.");
      return;
    }

    const items = cart.map((line) => {
      const { product, quantity, personalization, variants } = line;
      const pricing = getCartLinePricing(line, promotions);
      const unitPrice = pricing.finalPrice;
      const variantList = Array.isArray(variants) ? variants : [];
      return {
        id: product.id,
        title: product.title,
        price: unitPrice,
        unit_price: unitPrice,
        ...(pricing.hasDiscount
          ? { original_price: pricing.listPrice, discount_percent: pricing.discountPercent }
          : {}),
        promo_active: product.promo_active,
        promo_price: product.promo_price,
        quantity,
        image: product.image || null,
        ...(personalization ? { personalization: String(personalization).trim() } : {}),
        /* Box cadeau : emballage choisi et articles remplacés */
        ...(product.isGiftBox && product.description ? { box_options: product.description } : {}),
        ...(product._boxSelection ? { box_selection: product._boxSelection } : {}),
        ...(variantList.length ? { variants: variantList } : {}),
      };
    });

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_first_name: form.firstName,
          customer_last_name: form.lastName,
          customer_email: form.email || null,
          customer_phone: form.phone,
          delivery_address: form.address,
          delivery_zone_id: selectedLocation.zoneId,
          delivery_place: selectedLocation.place,
          notes: form.notes || null,
          items,
          total: grandTotal,
          payment_method: paymentMethod,
          om_test_key: getOrangeTestKey(),
        }),
      });
      const data = await res.json();
      if (data.code === "PRICE_CHANGED") {
        applyNewPrices(data.items.map((c) => ({ ...c, lineKey: cart[c.index]?.lineKey })));
        const list = data.items
          .map((c) => `« ${c.title} » : ${formatFcfa(c.old_price)} → ${formatFcfa(c.new_price)}`)
          .join(", ");
        setError(`Le prix a changé depuis l'ajout au panier. ${list}. Votre commande n'est pas encore passée : vérifiez le nouveau total puis validez à nouveau.`);
        return;
      }
      if (data.code === "DELIVERY_PRICE_CHANGED") {
        loadZones();
        setError("Le prix de livraison a changé. Votre commande n'est pas encore passée : vérifiez le nouveau total puis validez à nouveau.");
        return;
      }
      if (!data.success) {
        setError(data.message || "Erreur lors de la commande.");
        return;
      }

      if (data.payment_url) {
        const payRef =
          data.order_reference ||
          data.order?.reference ||
          data.order?.order_reference ||
          null;
        if (payRef) {
          try {
            sessionStorage.setItem(PAYMENT_REF_KEY, payRef);
            sessionStorage.setItem("rassoul_om_order_ref", payRef);
          } catch {
            /* ignore */
          }
        }
        /* Panier conservé : il sera vidé une fois le paiement confirmé */
        markPendingPayment(payRef);
        window.location.href = data.payment_url;
        return;
      }

      setOrderReference(
        data.order_reference ||
          data.order?.reference ||
          data.order?.order_reference ||
          null
      );
      clearCart();
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      setSuccess(true);
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <section className="w-full flex flex-col items-center px-4 pt-24 md:pt-28 pb-16 md:pb-20">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center gap-5 text-center max-w-sm"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 20 }}
            className="w-20 h-20 rounded-full bg-emerald-500/15 flex items-center justify-center"
          >
            <CheckCircle size={40} className="text-emerald-600" />
          </motion.div>

          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#D7A12B] font-semibold mb-2">
              Commande reçue
            </p>
            <h1 className="font-serif text-2xl md:text-3xl text-[#0a0a0a] mb-3">
              Merci pour votre commande !
            </h1>
            {orderReference && (
              <p className="text-sm text-neutral-500 mb-2">
                Référence commande :{" "}
                <span className="text-[#D7A12B] font-semibold font-mono tracking-wider">
                  {orderReference}
                </span>
              </p>
            )}
            <p className="text-sm text-neutral-500 leading-relaxed">
              Un email de confirmation avec votre facture PDF vous a été envoyé si vous avez
              renseigné votre adresse email.
              <br />
              <span className="text-[#D7A12B] font-medium">Paiement à la livraison.</span>
            </p>
          </div>

          <Link
            to="/shop"
            className="mt-3 px-8 py-3 rounded-full bg-[#D7A12B] text-[#0a0a0a] text-[11px] uppercase tracking-[0.2em] font-bold hover:bg-[#E8B945] transition-all"
          >
            Continuer mes achats
          </Link>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="w-full px-4 md:px-8 lg:px-12 pt-24 pb-32">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 text-neutral-500 hover:text-[#0a0a0a] text-xs uppercase tracking-[0.1em] mb-6 transition-colors"
        >
          <ArrowLeft size={14} /> Retour au panier
        </Link>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.05 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-6 h-px bg-[#D7A12B]" />
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#D7A12B] font-semibold">
            Commander
          </span>
        </div>
        <h1 className="font-serif text-2xl md:text-3xl text-[#0a0a0a]">Finaliser ma commande</h1>
      </motion.div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="lg:col-span-2 space-y-5"
          >
            <h2 className="font-serif text-lg text-[#0a0a0a]">Vos informations</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1.5"><User size={10} />Prénom *</span>
                </label>
                <input {...field("firstName")} required placeholder="Aminata" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1.5"><User size={10} />Nom *</span>
                </label>
                <input {...field("lastName")} required placeholder="Diallo" className={inputCls} />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1.5">
                  <Mail size={10} />Email{" "}
                  <span className="text-neutral-400 normal-case tracking-normal font-normal">(optionnel)</span>
                </span>
              </label>
              <input {...field("email")} type="email" placeholder="aminata@exemple.com" className={inputCls} />
            </div>

            <div>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1.5"><Phone size={10} />Numéro de téléphone *</span>
              </label>
              <input {...field("phone")} required type="tel" placeholder="+221 77 000 00 00" className={inputCls} />
            </div>

            <div className="pt-1">
              <h2 className="font-serif text-lg text-[#0a0a0a] mb-3">Livraison</h2>
              {zones ? (
                <DeliveryLocationPicker
                  zones={zones}
                  value={deliveryLocation}
                  onChange={handleLocationChange}
                />
              ) : zonesError ? (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm flex items-center justify-between gap-3">
                  <span>Impossible de charger les tarifs de livraison.</span>
                  <button type="button" onClick={loadZones} className="font-semibold underline shrink-0">
                    Réessayer
                  </button>
                </div>
              ) : (
                <div className="h-12 rounded-xl bg-neutral-100 animate-pulse" aria-label="Chargement des tarifs de livraison" />
              )}
            </div>

            <div>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1.5"><MapPin size={10} />Adresse précise *</span>
              </label>
              <textarea
                {...field("address")}
                required
                rows={3}
                placeholder="Rue, numéro de villa, point de repère…"
                className={`${inputCls} resize-none`}
              />
            </div>

            <div>
              <label className={labelCls}>
                Notes{" "}
                <span className="text-neutral-400 normal-case tracking-normal font-normal">(optionnel)</span>
              </label>
              <textarea
                {...field("notes")}
                rows={2}
                placeholder="Instructions particulières pour la livraison…"
                className={`${inputCls} resize-none`}
              />
            </div>

            <div>
              <p className={labelCls}>Moyen de paiement</p>
              <div className={`grid gap-2 sm:gap-3 ${codAvailable ? "grid-cols-3" : "grid-cols-2"}`}>
                <label
                  className={`flex flex-col items-center justify-center gap-2 p-3 sm:p-4 rounded-xl border cursor-pointer text-center transition-colors min-h-[108px] ${
                    !omReady
                      ? "opacity-50 cursor-not-allowed border-black/[0.08]"
                      : paymentMethod === "orange_money"
                        ? "border-black bg-black"
                        : "border-black/[0.08] hover:border-black/30"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "orange_money"}
                    disabled={!omReady}
                    onChange={() => setPaymentMethod("orange_money")}
                    className="sr-only"
                  />
                  <OrangeMoneyLogo className="h-9 sm:h-11 w-auto" />
                  <span className={`text-[11px] sm:text-xs font-semibold leading-tight ${paymentMethod === "orange_money" && omReady ? "text-white" : "text-[#0a0a0a]"}`}>
                    Orange Money
                  </span>
                  {!omReady && (
                    <span className="text-[9px] text-neutral-400">Indisponible</span>
                  )}
                </label>

                <label
                  className={`flex flex-col items-center justify-center gap-2 p-3 sm:p-4 rounded-xl border cursor-pointer text-center transition-colors min-h-[108px] ${
                    !waveReady
                      ? "opacity-50 cursor-not-allowed border-black/[0.08]"
                      : paymentMethod === "wave"
                        ? "border-black bg-black"
                        : "border-black/[0.08] hover:border-black/30"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "wave"}
                    disabled={!waveReady}
                    onChange={() => setPaymentMethod("wave")}
                    className="sr-only"
                  />
                  <WaveLogo className="h-9 sm:h-11 w-auto" />
                  <span className={`text-[11px] sm:text-xs font-semibold leading-tight ${paymentMethod === "wave" && waveReady ? "text-white" : "text-[#0a0a0a]"}`}>
                    Wave
                  </span>
                  {!waveReady && (
                    <span className="text-[9px] text-neutral-400">Indisponible</span>
                  )}
                </label>

                {codAvailable && (
                  <label
                    className={`flex flex-col items-center justify-center gap-2 p-3 sm:p-4 rounded-xl border cursor-pointer text-center transition-colors min-h-[108px] ${
                      paymentMethod === "cash_on_delivery"
                        ? "border-[#D7A12B] bg-[#D7A12B]/8"
                        : "border-black/[0.08] hover:border-black/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "cash_on_delivery"}
                      onChange={() => setPaymentMethod("cash_on_delivery")}
                      className="sr-only"
                    />
                    <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#D7A12B]/20 flex items-center justify-center">
                      <Truck size={18} className="text-[#D7A12B]" />
                    </div>
                    <span className="text-[11px] sm:text-xs font-semibold text-[#0a0a0a] leading-tight">
                      À la livraison
                    </span>
                  </label>
                )}
              </div>
            </div>

            {error && (
              <div ref={errorRef} role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                {error}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="lg:col-span-1"
          >
            <div className="sticky top-28 rounded-2xl premium-card border border-black/[0.08] p-5 md:p-6">
              <div className="flex items-center gap-2 mb-5">
                <ShoppingBag size={15} className="text-[#D7A12B]" />
                <h3 className="font-serif text-base text-[#0a0a0a]">Résumé</h3>
              </div>

              <div className="space-y-3 mb-5 pb-4 border-b border-black/[0.08] max-h-52 overflow-y-auto">
                {cart.map((line) => {
                  const { product, quantity, personalization, variants, lineKey } = line;
                  const pricing = getCartLinePricing(line, promotions);
                  return (
                  <div key={lineKey || product.id} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-neutral-100 flex-shrink-0 border border-black/[0.06]">
                      <img
                        src={
                          product.image ||
                          "/assets/images/WhatsApp Image 2026-03-24 at 01.34.16.jpeg"
                        }
                        alt={product.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#0a0a0a] font-medium truncate">{product.title}</p>
                      {formatVariantsLabel(variants) && (
                        <p className="text-[10px] text-[#D7A12B] mt-0.5 line-clamp-2">
                          {formatVariantsLabel(variants)}
                        </p>
                      )}
                      {product.isGiftBox && product.description && (
                        <p className="text-[10px] text-neutral-500 mt-0.5 line-clamp-4">
                          {product.description}
                        </p>
                      )}
                      {personalization && (
                        <p className="text-[10px] text-[#D7A12B] mt-0.5 line-clamp-2">
                          Personnalisation : « {personalization} »
                        </p>
                      )}
                      <p className="text-[10px] text-neutral-500">×{quantity}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#0a0a0a] flex-shrink-0 text-right">
                      {(pricing.finalPrice * quantity).toLocaleString("fr-FR")}
                      {pricing.hasDiscount && (
                        <span className="block text-[10px] font-normal text-neutral-400 line-through">
                          {(pricing.listPrice * quantity).toLocaleString("fr-FR")}
                        </span>
                      )}
                    </span>
                  </div>
                  );
                })}
              </div>

              <div className="space-y-2 mb-5">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">Sous-total</span>
                  <span className="text-[#0a0a0a]">{cartTotal.toLocaleString("fr-FR")} FCFA</span>
                </div>
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-neutral-500">
                    Livraison
                    {selectedLocation && (
                      <span className="block text-[10px] text-neutral-400">{selectedLocation.place}</span>
                    )}
                  </span>
                  {selectedLocation ? (
                    <span className="text-[#0a0a0a]">{formatFcfa(deliveryPrice)}</span>
                  ) : (
                    <span className="text-neutral-400 text-right">Choisissez votre lieu</span>
                  )}
                </div>
                <div className="flex justify-between font-semibold pt-2 border-t border-black/[0.08]">
                  <span className="text-sm text-[#0a0a0a]">Total</span>
                  <span className="text-lg font-serif text-[#D7A12B]">
                    {grandTotal.toLocaleString("fr-FR")} FCFA
                  </span>
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={submitting || cart.length === 0}
                whileTap={{ scale: 0.97 }}
                className={`w-full py-3.5 rounded-full text-[11px] uppercase tracking-[0.2em] font-bold
                           disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300
                           flex items-center justify-center gap-2.5
                           ${paymentMethod === "orange_money" || paymentMethod === "wave"
                             ? "bg-black text-white hover:bg-[#111]"
                             : "bg-[#D7A12B] text-[#0a0a0a] hover:bg-[#E8B945]"}`}
              >
                {submitting ? (
                  "Envoi en cours…"
                ) : paymentMethod === "orange_money" ? (
                  <>
                    <OrangeMoneyLogo className="h-7 w-auto" />
                    <span>Payer maintenant</span>
                  </>
                ) : paymentMethod === "wave" ? (
                  <>
                    <WaveLogo className="h-7" />
                    <span>Payer maintenant</span>
                  </>
                ) : (
                  "Commander maintenant"
                )}
              </motion.button>

              <p className="text-center text-[10px] text-neutral-400 mt-3">
                {paymentMethod === "orange_money"
                  ? "Vous serez redirigé vers Orange Money"
                  : paymentMethod === "wave"
                    ? "Vous serez redirigé vers Wave"
                    : "Paiement à la livraison"}
              </p>
            </div>
          </motion.div>
        </div>
      </form>
    </section>
  );
}
