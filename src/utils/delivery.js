/**
 * Livraison par lieu : Dakar (par quartier, en zones) et hors Dakar (prix unique par ville).
 * Les zones et tarifs sont gérés dans l'admin (onglet Livraison) ; le serveur recalcule
 * toujours le prix à partir du lieu choisi.
 */

const LOCATION_STORAGE_KEY = "rassoul_delivery_location";

/** GET /api/settings/delivery → liste des zones (lève une erreur si indisponible) */
export async function fetchDeliveryZones() {
  const res = await fetch("/api/settings/delivery", { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !Array.isArray(data.zones)) {
    throw new Error(data.message || "Tarifs de livraison indisponibles");
  }
  return data.zones;
}

export function formatFcfa(amount) {
  return `${Number(amount || 0).toLocaleString("fr-FR")} FCFA`;
}

export function getDakarZones(zones) {
  return (zones || []).filter((z) => z.region === "dakar");
}

/** Villes hors Dakar, chacune avec son prix unique */
export function getOutsideDakarPlaces(zones) {
  return (zones || [])
    .filter((z) => z.region === "hors_dakar")
    .flatMap((z) => z.places.map((place) => ({ zoneId: z.id, place, price: z.price })));
}

export function getMinDeliveryPrice(zones) {
  const prices = (zones || []).map((z) => Number(z.price)).filter((n) => Number.isFinite(n));
  return prices.length ? Math.min(...prices) : null;
}

/** Retrouve le lieu choisi ({ zoneId, place }) dans les zones actuelles */
export function findDeliveryLocation(zones, location) {
  if (!location?.zoneId || !location?.place) return null;
  const zone = (zones || []).find((z) => z.id === location.zoneId);
  if (!zone || !zone.places.includes(location.place)) return null;
  return {
    zoneId: zone.id,
    zoneName: zone.name,
    region: zone.region,
    place: location.place,
    price: zone.price,
  };
}

export function loadSavedDeliveryLocation() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCATION_STORAGE_KEY) || "null");
    return saved && typeof saved === "object" ? saved : null;
  } catch {
    return null;
  }
}

export function saveDeliveryLocation(location) {
  try {
    if (location) localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
    else localStorage.removeItem(LOCATION_STORAGE_KEY);
  } catch {
    /* stockage indisponible (navigation privée) */
  }
}
