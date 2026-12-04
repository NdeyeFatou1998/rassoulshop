/**
 * PromotionsContext — Remises globales gérées dans Admin → Promotions.
 * Rechargées à l'ouverture et au retour sur l'onglet pour que tout le site
 * (cartes, fiches, box, panier, checkout) affiche les prix à jour.
 */

import { createContext, useContext, useEffect, useState } from "react";
import { fetchPromotions } from "../services/api";
import { NO_PROMOTIONS } from "../utils/pricing";

const PromotionsContext = createContext(NO_PROMOTIONS);

export function usePromotions() {
  return useContext(PromotionsContext);
}

export function PromotionsProvider({ children }) {
  const [promotions, setPromotions] = useState(NO_PROMOTIONS);

  useEffect(() => {
    let cancelled = false;

    function load() {
      fetchPromotions()
        .then((data) => {
          if (!cancelled && data) setPromotions({ ...data, loaded: true });
        })
        .catch((error) => {
          console.warn("Promotions:", error.message);
          /* API injoignable : on garde les prix normaux et le paiement à la livraison */
          if (!cancelled) setPromotions((prev) => ({ ...prev, loaded: true }));
        });
    }

    function onVisible() {
      if (document.visibilityState === "visible") load();
    }

    load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("rassoul:promotions-updated", load);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("rassoul:promotions-updated", load);
    };
  }, []);

  return <PromotionsContext.Provider value={promotions}>{children}</PromotionsContext.Provider>;
}
