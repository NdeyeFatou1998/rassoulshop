/**
 * CartContext - Gestion globale du panier d'achat
 *
 * Chaque ligne : { lineKey, product, quantity, personalization?, variants? }
 */

import { createContext, useContext, useState, useEffect, useRef } from "react";
import { getCartLineUnitPrice } from "../utils/pricing";
import { usePromotions } from "./PromotionsContext";
import { getCartLineKey, normalizeCartItem, normalizeVariants } from "../utils/cartLine";

const CartContext = createContext();

/*
 * Paiement en ligne (Wave / Orange Money) : le panier n'est vidé qu'une fois le
 * paiement confirmé. Si le client revient en arrière depuis la page de paiement,
 * son panier est intact.
 */
const PENDING_PAYMENT_KEY = "rassoul_pending_payment_ref";

export function markPendingPayment(ref) {
  if (!ref) return;
  try {
    localStorage.setItem(PENDING_PAYMENT_KEY, ref);
  } catch {
    /* ignore */
  }
}

function getPendingPayment() {
  try {
    return localStorage.getItem(PENDING_PAYMENT_KEY) || "";
  } catch {
    return "";
  }
}

function clearPendingPayment() {
  try {
    localStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch {
    /* ignore */
  }
}

export function useCart() {
  return useContext(CartContext);
}

export function CartProvider({ children }) {
  const promotions = usePromotions();
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem("rassoul_cart");
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeCartItem) : [];
    } catch {
      return [];
    }
  });

  const flyTargetRef = useRef(null);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    localStorage.setItem("rassoul_cart", JSON.stringify(cart));
  }, [cart]);

  /* Paiement en attente : vider le panier seulement si la commande est payée */
  useEffect(() => {
    let cancelled = false;

    async function checkPendingPayment() {
      const ref = getPendingPayment();
      if (!ref) return;
      try {
        const res = await fetch(`/api/payments/order/${encodeURIComponent(ref)}`);
        const data = await res.json();
        if (cancelled || !data?.success) return;
        const status = data.order?.payment_status;
        if (status === "paid") {
          setCart([]);
          clearPendingPayment();
        } else if (status === "failed") {
          clearPendingPayment();
        }
      } catch {
        /* réseau : on réessaiera au prochain chargement */
      }
    }

    function handlePageShow(event) {
      if (event.persisted) checkPendingPayment();
    }

    checkPendingPayment();
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const cartTotal = cart.reduce(
    (sum, item) => sum + getCartLineUnitPrice(item, promotions) * item.quantity,
    0
  );

  /**
   * @param {object} product
   * @param {number} quantity
   * @param {string|null} personalization
   * @param {Array} variants
   */
  function addToCart(product, quantity = 1, personalization = null, variants = []) {
    const perso = product.is_personalizable
      ? String(personalization || "").trim()
      : "";
    const selectedVariants = normalizeVariants(variants);
    const lineKey = getCartLineKey(product.id, perso, selectedVariants);

    setCart((prev) => {
      const existing = prev.find((item) => item.lineKey === lineKey);
      if (existing) {
        return prev.map((item) =>
          item.lineKey === lineKey
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          lineKey,
          product,
          quantity,
          ...(perso ? { personalization: perso } : {}),
          ...(selectedVariants.length ? { variants: selectedVariants } : {}),
        },
      ];
    });

    setBump(true);
    setTimeout(() => setBump(false), 400);
  }

  function removeFromCart(lineKey) {
    setCart((prev) => prev.filter((item) => item.lineKey !== lineKey));
  }

  function updateQuantity(lineKey, newQuantity) {
    if (newQuantity < 1) {
      removeFromCart(lineKey);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.lineKey === lineKey ? { ...item, quantity: newQuantity } : item
      )
    );
  }

  /**
   * Prix refusés par le serveur (modifiés depuis l'ajout au panier) : on affiche les nouveaux.
   * @param {Array<{ lineKey, list_price, own_price, personalized }>} changes
   */
  function applyNewPrices(changes) {
    setCart((prev) =>
      prev.map((item) => {
        const change = changes.find((c) => c.lineKey === item.lineKey);
        if (!change) return item;
        return {
          ...item,
          product: {
            ...item.product,
            _cartListPrice: change.list_price,
            _cartOwnPrice: change.own_price,
            _cartPersonalized: change.personalized,
            /* Le serveur vient de décider : l'ancienne date de fin (peut-être prolongée) ne compte plus */
            promo_ends_at: null,
          },
        };
      })
    );
    /* La différence peut venir d'une promotion activée ou terminée entre-temps */
    window.dispatchEvent(new Event("rassoul:promotions-updated"));
  }

  function clearCart() {
    setCart([]);
    clearPendingPayment();
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartTotal,
        addToCart,
        removeFromCart,
        updateQuantity,
        applyNewPrices,
        clearCart,
        flyTargetRef,
        bump,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
