/**
 * Service API - Communication avec le backend Rassoul Shop
 * 
 * Centralise tous les appels HTTP vers l'API REST Express.
 * En développement, les requêtes sont proxifiées via Vite (vite.config.js).
 * En production, utilise l'URL de base configurée.
 * 
 * Fonctions disponibles :
 * - fetchProducts()       → Liste des produits (avec filtres)
 * - fetchProductById(id)  → Détail d'un produit
 * - fetchCategories()     → Liste des catégories
 */

/* URL de base de l'API - en dev, Vite proxy vers localhost:3001 */
const API_BASE = "/api";

/**
 * Récupère la liste des produits depuis l'API
 * @param {Object} options - Options de filtrage
 * @param {string} [options.category] - Filtrer par catégorie
 * @param {number} [options.limit] - Limiter le nombre de résultats
 * @param {string} [options.sort] - Trier (ex: "price", "-rating")
 * @returns {Promise<Array>} Liste des produits
 */
export async function fetchProducts({ category, limit, sort } = {}) {
  try {
    /* Construction dynamique des paramètres de query */
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (limit) params.set("limit", String(limit));
    if (sort) params.set("sort", sort);

    const query = params.toString() ? `?${params.toString()}` : "";
    const response = await fetch(`${API_BASE}/products${query}`);

    if (!response.ok) throw new Error("API indisponible");

    const data = await response.json();
    return Array.isArray(data.products) ? data.products : [];
  } catch (error) {
    console.warn("API indisponible:", error.message);
    return [];
  }
}

/**
 * Récupère un produit par son ID
 * @param {number} id - ID du produit
 * @param {AbortSignal} [options.signal] - Annule la requête à la sortie de la fiche
 * @returns {Promise<Object|null>} Détail du produit, ou null si introuvable
 */
export async function fetchProductById(id, { signal } = {}) {
  const response = await fetch(`${API_BASE}/products/${id}`, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Impossible de charger le produit");
  return response.json();
}

/**
 * Récupère la liste des catégories disponibles
 * @returns {Promise<Array<string>>} Liste des catégories (slugs)
 */
export async function fetchCategories() {
  try {
    const response = await fetch(`${API_BASE}/products/categories`);
    if (!response.ok) throw new Error("Catégories indisponibles");
    const data = await response.json();
    return data.categories;
  } catch (error) {
    console.warn("Erreur catégories:", error.message);
    return ["peluches", "montres", "bijoux", "sets-cadeau", "sacs", "accessoires"];
  }
}

/**
 * Récupère les catégories complètes (nom, slug, image_url, etc.)
 * @param {Object} [options]
 * @param {boolean} [options.activeOnly=true] - Uniquement les catégories actives
 * @returns {Promise<Array>}
 */
export async function fetchCategoriesFull({ activeOnly = true } = {}) {
  try {
    const query = activeOnly ? "?active=true" : "";
    const response = await fetch(`${API_BASE}/categories${query}`);
    if (!response.ok) throw new Error("Catégories indisponibles");
    const data = await response.json();
    return Array.isArray(data.categoriesFull) ? data.categoriesFull : [];
  } catch (error) {
    console.warn("Erreur catégories complètes:", error.message);
    return [];
  }
}

/** GET /api/gift-boxes — Box cadeaux publiques */
export async function fetchGiftBoxes() {
  try {
    const response = await fetch(`${API_BASE}/gift-boxes`);
    if (!response.ok) throw new Error("Box cadeaux indisponibles");
    const { giftBoxes } = await response.json();
    return Array.isArray(giftBoxes) ? giftBoxes.filter((box) => box.active) : [];
  } catch (error) {
    console.warn("Erreur récupération box cadeaux:", error.message);
    return [];
  }
}

/** GET /api/home/banner — Bannière hero page d'accueil */
export async function fetchHomeBanner() {
  try {
    const response = await fetch(`${API_BASE}/home/banner`);
    if (response.status === 404) return null;
    if (!response.ok) return null;
    const data = await response.json();
    return data.banner || null;
  } catch {
    return null;
  }
}


/** GET /api/settings/promotions — Promotions globales (personnalisés / autres articles) */
export async function fetchPromotions() {
  const response = await fetch(`${API_BASE}/settings/promotions`, { cache: "no-store" });
  if (!response.ok) throw new Error("Promotions indisponibles");
  const data = await response.json();
  return data.promotions;
}
