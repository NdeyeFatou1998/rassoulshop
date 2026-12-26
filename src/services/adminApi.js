/**
 * Service API Admin — Communication authentifiée avec le backend
 *
 * Centralise tous les appels HTTP admin vers l'API REST.
 * Chaque requête inclut automatiquement le token JWT dans les headers.
 *
 * Modules :
 *   - Auth      : login, me, changePassword
 *   - Users     : CRUD admins/assistants
 *   - Products  : CRUD produits + variantes
 *   - Lookbook  : CRUD médias
 *   - About     : CRUD sections + images
 *   - Orders    : liste, détail, update statut, stats
 */

import { downloadBlobAsFile } from "../utils/downloadFile";

export { downloadBlobAsFile };

const API_BASE = "/api";

/* ------------------------------------------------------------------ */
/*  Helpers — Requêtes avec token JWT                                  */
/* ------------------------------------------------------------------ */

/** Récupère le token JWT stocké en localStorage */
function getToken() {
  return localStorage.getItem("rassoul_admin_token");
}

/** Headers standard avec Authorization Bearer */
function authHeaders(extra = {}) {
  const token = getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/** Headers pour requêtes binaires (PDF, etc.) */
function authHeadersBinary(extra = {}) {
  const token = getToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/** Requête générique avec gestion d'erreur */
async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || data.error || `Erreur ${response.status}`);
  }
  return data;
}

/* ================================================================== */
/*  AUTH                                                                */
/* ================================================================== */

/** POST /api/auth/login — Connexion admin */
export async function login(email, password) {
  return apiRequest(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

/** GET /api/auth/me — Infos utilisateur connecté */
export async function getMe() {
  return apiRequest(`${API_BASE}/auth/me`, {
    headers: authHeaders(),
  });
}

/** PUT /api/auth/change-password — Changer son mot de passe */
export async function changePassword(currentPassword, newPassword) {
  return apiRequest(`${API_BASE}/auth/change-password`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

/** POST /api/auth/forgot-password — Mot de passe temporaire par email */
export async function forgotPassword(email) {
  return apiRequest(`${API_BASE}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

/* ================================================================== */
/*  USERS                                                              */
/* ================================================================== */

/** GET /api/users — Liste des utilisateurs */
export async function fetchUsers() {
  return apiRequest(`${API_BASE}/users`, { headers: authHeaders() });
}

/** POST /api/users — Créer un utilisateur */
export async function createUser(userData) {
  return apiRequest(`${API_BASE}/users`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(userData),
  });
}

/** PUT /api/users/:id — Modifier un utilisateur */
export async function updateUser(id, userData) {
  return apiRequest(`${API_BASE}/users/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(userData),
  });
}

/** DELETE /api/users/:id — Supprimer un utilisateur */
export async function deleteUser(id) {
  return apiRequest(`${API_BASE}/users/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/* ================================================================== */
/*  PRODUCTS                                                           */
/* ================================================================== */

/** GET /api/products — Liste des produits */
export async function fetchAdminProducts(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`${API_BASE}/products${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
}

/** GET /api/products/:id — Détail d'un produit */
export async function fetchAdminProduct(id) {
  return apiRequest(`${API_BASE}/products/${id}`, {
    headers: authHeaders(),
  });
}

/** POST /api/products — Créer un produit (JSON) */
export async function createProduct(productData) {
  return apiRequest(`${API_BASE}/products`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(productData),
  });
}

/** PUT /api/products/:id — Modifier un produit (JSON) */
export async function updateProduct(id, productData) {
  return apiRequest(`${API_BASE}/products/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(productData),
  });
}

/** DELETE /api/products/:id — Supprimer un produit */
export async function deleteProduct(id) {
  return apiRequest(`${API_BASE}/products/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/** POST /api/products/:id/variants — Ajouter une variante */
export async function addVariant(productId, variantData) {
  return apiRequest(`${API_BASE}/products/${productId}/variants`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(variantData),
  });
}

/** DELETE /api/products/variants/:vid — Supprimer une variante */
export async function deleteVariant(vid) {
  return apiRequest(`${API_BASE}/products/variants/${vid}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/** GET /api/products/promos — Produits en promo */
export async function fetchPromos() {
  return apiRequest(`${API_BASE}/products/promos`);
}

/* ================================================================== */
/*  LOOKBOOK                                                           */
/* ================================================================== */

/** GET /api/lookbook — Liste des médias */
export async function fetchLookbook() {
  return apiRequest(`${API_BASE}/lookbook`);
}

/** POST /api/lookbook — Ajouter un média (FormData avec fichier) */
export async function createLookbookItem(formData) {
  const token = getToken();
  const response = await fetch(`${API_BASE}/lookbook`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Erreur upload");
  return data;
}

/** PUT /api/lookbook/:id — Modifier un média */
export async function updateLookbookItem(id, data) {
  return apiRequest(`${API_BASE}/lookbook/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
}

/** DELETE /api/lookbook/:id — Supprimer un média */
export async function deleteLookbookItem(id) {
  return apiRequest(`${API_BASE}/lookbook/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/** GET /api/lookbook/banner — Bannière hero */
export async function fetchLookbookBanner() {
  return apiRequest(`${API_BASE}/lookbook/banner`);
}

/** PUT /api/lookbook/banner — Modifier la bannière (FormData avec fichier) */
export async function updateLookbookBanner(formData) {
  const token = getToken();
  const response = await fetch(`${API_BASE}/lookbook/banner`, {
    method: "PUT",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Erreur upload bannière");
  return data;
}

/* ================================================================== */
/*  BANNIÈRE ACCUEIL                                                   */
/* ================================================================== */

/** GET /api/home/banner — Bannière hero accueil */
export async function fetchHomeBanner() {
  return apiRequest(`${API_BASE}/home/banner`);
}

/** PUT /api/home/banner — Modifier la bannière accueil (FormData avec fichier) */
export async function updateHomeBanner(formData) {
  const token = getToken();
  const response = await fetch(`${API_BASE}/home/banner`, {
    method: "PUT",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || "Erreur upload bannière");
  return data;
}

/* ================================================================== */
/*  ABOUT                                                              */
/* ================================================================== */

/** GET /api/about — Sections À Propos */
export async function fetchAbout() {
  return apiRequest(`${API_BASE}/about`);
}

/** POST /api/about — Créer une section */
export async function createAboutSection(data) {
  return apiRequest(`${API_BASE}/about`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
}

/** PUT /api/about/:id — Modifier une section */
export async function updateAboutSection(id, data) {
  return apiRequest(`${API_BASE}/about/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
}

/** DELETE /api/about/:id — Supprimer une section */
export async function deleteAboutSection(id) {
  return apiRequest(`${API_BASE}/about/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/** POST /api/about/:id/images — Ajouter une image (FormData) */
export async function addAboutImage(sectionId, formData) {
  const token = getToken();
  const response = await fetch(`${API_BASE}/about/${sectionId}/images`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Erreur upload");
  return data;
}

/** DELETE /api/about/images/:imgId — Supprimer une image */
export async function deleteAboutImage(imgId) {
  return apiRequest(`${API_BASE}/about/images/${imgId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/* ================================================================== */
/*  ORDERS                                                             */
/* ================================================================== */

/** GET /api/orders — Liste des commandes */
export async function fetchOrders(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`${API_BASE}/orders${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
}

/** GET /api/orders/:id — Détail d'une commande */
export async function fetchOrder(id) {
  return apiRequest(`${API_BASE}/orders/${id}`, {
    headers: authHeaders(),
  });
}

/** GET /api/orders/:id/invoice — Facture PDF (même fichier que l'email client) */
export async function fetchOrderInvoicePdf(id) {
  const response = await fetch(`${API_BASE}/orders/${id}/invoice`, {
    headers: authHeadersBinary(),
  });
  const contentType = response.headers.get("content-type") || "";

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || `Erreur ${response.status}`);
  }

  if (!contentType.includes("pdf")) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Réponse invalide (PDF attendu)");
  }

  const blob = await response.blob();
  return blob.type.includes("pdf")
    ? blob
    : new Blob([await blob.arrayBuffer()], { type: "application/pdf" });
}

/** Télécharge la facture PDF d'une commande */
export async function downloadOrderInvoicePdf(id, filename) {
  const blob = await fetchOrderInvoicePdf(id);
  await downloadBlobAsFile(blob, filename);
}

/** PUT /api/orders/:id — Modifier le statut */
export async function updateOrderStatus(id, status) {
  return apiRequest(`${API_BASE}/orders/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ status }),
  });
}

/** DELETE /api/orders/:id — Supprimer */
export async function deleteOrder(id) {
  return apiRequest(`${API_BASE}/orders/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/** GET /api/audit-logs — Journal de suivi (admins) */
export async function fetchAuditLogs(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`${API_BASE}/audit-logs${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
}

/* ================================================================== */
/*  POINTAGE (ATTENDANCE)                                              */
/* ================================================================== */

/** GET /api/attendance/assistants — liste assistants + statut pointage */
export async function fetchAttendanceAssistants() {
  return apiRequest(`${API_BASE}/attendance/assistants`, {
    headers: authHeaders(),
  });
}

/** POST /api/attendance/clock — pointer (arrivée/descente auto) avec PIN + photo */
export async function clockAttendance({ assistantId, pin, photo }) {
  return apiRequest(`${API_BASE}/attendance/clock`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ assistantId, pin, photo }),
  });
}

/** GET /api/attendance/history — historique des sessions */
export async function fetchAttendanceHistory(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`${API_BASE}/attendance/history${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
}

/** PUT /api/attendance/pin — assistant change son PIN (currentPin) ou admin change PIN assistant (adminPin) */
export async function changeAttendancePin(payload) {
  return apiRequest(`${API_BASE}/attendance/pin`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

/** PUT /api/attendance/admin-pin — admin / sous-admin change son propre PIN */
export async function changeAdminPin({ currentPin, newPin }) {
  return apiRequest(`${API_BASE}/attendance/admin-pin`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ currentPin, newPin }),
  });
}

/** DELETE /api/attendance/:id — admin supprime un pointage */
export async function deleteAttendanceSession(id) {
  return apiRequest(`${API_BASE}/attendance/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

/** DELETE /api/attendance — admin supprime plusieurs pointages */
export async function deleteAttendanceSessions(ids) {
  return apiRequest(`${API_BASE}/attendance`, {
    method: "DELETE",
    headers: authHeaders(),
    body: JSON.stringify({ ids }),
  });
}

/** GET /api/settings — Paramètres boutique */
export async function fetchShopSettings() {
  return apiRequest(`${API_BASE}/settings`, { headers: authHeaders() });
}

/** PUT /api/settings/low-stock-threshold — Seuil stock faible */
export async function updateLowStockThreshold(lowStockThreshold) {
  return apiRequest(`${API_BASE}/settings/low-stock-threshold`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ lowStockThreshold }),
  });
}

/** PUT /api/settings/delivery-price — Frais de livraison */
export async function updateDeliveryPrice(deliveryPrice) {
  return apiRequest(`${API_BASE}/settings/delivery-price`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ deliveryPrice }),
  });
}

/** PUT /api/settings/delivery-zones — Zones et tarifs de livraison */
export async function updateDeliveryZones(zones) {
  return apiRequest(`${API_BASE}/settings/delivery-zones`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ zones }),
  });
}

/** GET /api/orders/stats/summary — Statistiques dashboard (camelCase) */
export async function fetchDashboardStats() {
  const data = await apiRequest(`${API_BASE}/orders/stats/summary`, {
    headers: authHeaders(),
  });

  if (data.totalOrders != null) return data;

  const s = data.stats || {};
  return {
    totalOrders: Number(s.total_orders) || 0,
    pendingOrders: Number(s.pending) || 0,
    confirmedOrders: Number(s.confirmed) || 0,
    shippedOrders: Number(s.shipped) || 0,
    deliveredOrders: Number(s.delivered) || 0,
    cancelledOrders: Number(s.cancelled) || 0,
    refundedOrders: Number(s.refunded) || 0,
    totalRevenue: Number(s.total_revenue) || 0,
    revenueThisMonth: 0,
    totalProducts: 0,
    lowStock: 0,
    outOfStock: 0,
    totalUsers: 0,
  };
}

/** GET /api/settings/promotions — Promotions globales */
export async function fetchAdminPromotions() {
  const data = await apiRequest(`${API_BASE}/settings/promotions`, { headers: authHeaders() });
  return data.promotions;
}

/** PUT /api/settings/promotions — { personalized: { active, percent }, general: { active, percent } } */
export async function updatePromotions(promotions) {
  const data = await apiRequest(`${API_BASE}/settings/promotions`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ promotions }),
  });
  return data.promotions;
}

/** GET /api/stats/dashboard — Statistiques de ventes ({ from, to, range, method }) */
export async function fetchSalesDashboard(params = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value)
  ).toString();
  return apiRequest(`${API_BASE}/stats/dashboard${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
}

/* ================================================================== */
/*  ENVOIS D'ARGENT (Wave / Orange Money)                              */
/* ================================================================== */

/** GET /api/transfers — Configuration, plafonds et historique */
export async function fetchTransfers() {
  return apiRequest(`${API_BASE}/transfers`, { headers: authHeaders() });
}

/** GET /api/transfers/balance — Solde Wave */
export async function fetchWaveBalance() {
  const data = await apiRequest(`${API_BASE}/transfers/balance`, { headers: authHeaders() });
  return data.wave;
}

/** POST /api/transfers — { provider, phone, amount, name, reason, code, requestId } */
export async function createTransfer(payload) {
  return apiRequest(`${API_BASE}/transfers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

/** POST /api/transfers/:id/check — Relit le statut chez l'opérateur */
export async function checkTransfer(id) {
  return apiRequest(`${API_BASE}/transfers/${id}/check`, { method: "POST", headers: authHeaders() });
}

/** POST /api/transfers/:id/resolve — Clôture manuelle d'un envoi incertain */
export async function resolveTransfer(id, status, code) {
  return apiRequest(`${API_BASE}/transfers/${id}/resolve`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ status, code }),
  });
}
