/**
 * Page Admin Box Cadeau — /admin/gift-boxes
 *
 * CRUD complet des boxes cadeaux avec :
 * - Liste des boxes avec leurs articles
 * - Modal de création/édition avec sélection des articles (checkboxes)
 * - Box personnalisable : l'admin coche les articles remplaçables
 *   et pour chaque article remplaçable, choisit les produits de remplacement
 * - Upload d'image pour la box
 */

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Gift, Package, Check, ArrowRight } from "lucide-react";
import { isVipProduct } from "../../constants/categories";

export default function AdminGiftBoxes() {
  const token = localStorage.getItem("rassoul_admin_token");
  const [giftBoxes, setGiftBoxes] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBox, setEditingBox] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [customDraft, setCustomDraft] = useState({ name: "", image: "", uploading: false });

  /* État du formulaire box avec personnalisation */
  const emptyForm = {
    name: "", description: "", price: "", image: "", active: true,
    is_customizable: false,
    // Boîte VIP imposée (id produit catégorie « boites-vip ») — "" = au choix du client
    vip_product_id: "",
    // Articles catalogue : { product_id, quantity, is_replaceable, replacements }
    // Articles hors catalogue : { is_custom, temp_id?, item_id?, custom_name, custom_image, quantity }
    selectedItems: []
  };
  const [form, setForm] = useState(emptyForm);

  /* Charger les boxes et les produits */
  async function loadGiftBoxes() {
    setLoading(true);
    try {
      const res = await fetch("/api/gift-boxes?admin=true", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      setGiftBoxes(data.giftBoxes || []);
    } catch (err) {
      console.error("Erreur chargement boxes:", err);
    } finally {
      setLoading(false);
    }
  }

  async function loadProducts() {
    try {
      const res = await fetch("/api/products?admin=true&limit=500", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      setProducts(data.products || []);
    } catch (err) {
      console.error("Erreur chargement produits:", err);
    }
  }

  useEffect(() => { loadGiftBoxes(); loadProducts(); }, []);

  /* Boîtes VIP disponibles (produits de la catégorie « Boîtes VIP ») */
  const vipProducts = useMemo(() => products.filter((p) => isVipProduct(p)), [products]);

  /** Ouvrir modal pour créer une box */
  function handleNew() {
    setEditingBox(null);
    setForm({ ...emptyForm, selectedItems: [] });
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
    setShowModal(true);
  }

  /** Ouvrir modal pour éditer une box */
  function handleEdit(box) {
    setEditingBox(box);
    setForm({
      name: box.name || "",
      description: box.description || "",
      price: String(box.price || ""),
      image: box.image || "",
      active: box.active,
      is_customizable: box.is_customizable || false,
      vip_product_id: box.vip_product_id ? String(box.vip_product_id) : "",
      selectedItems: (box.items || []).map((item) => {
        const isCustom = Boolean(item.is_custom) || !item.product_id;
        if (isCustom) {
          return {
            item_id: item.item_id,
            is_custom: true,
            custom_name: item.custom_name || item.title || "",
            custom_image: item.custom_image || item.image || "",
            quantity: item.quantity || 1,
            is_replaceable: false,
            is_personalizable: Boolean(item.is_personalizable),
            replacements: [],
          };
        }
        return {
          item_id: item.item_id,
          product_id: item.product_id,
          quantity: item.quantity || 1,
          is_replaceable: item.is_replaceable || false,
          is_personalizable: Boolean(item.is_personalizable),
          replacements: (item.replacements || []).map((r) => r.product_id),
        };
      }),
    });
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
    setShowModal(true);
  }

  /** Fermer le modal */
  function closeModal() {
    setShowModal(false);
    setEditingBox(null);
    setForm({ ...emptyForm, selectedItems: [] });
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
  }

  /** Toggle un produit dans la sélection */
  function toggleProduct(productId) {
    const exists = form.selectedItems.find(i => i.product_id === productId);
    if (exists) {
      setForm({
        ...form,
        selectedItems: form.selectedItems.filter(i => i.product_id !== productId)
      });
    } else {
      setForm({
        ...form,
        selectedItems: [...form.selectedItems, {
          product_id: productId, quantity: 1, is_replaceable: false, replacements: [],
          is_personalizable: Boolean(products.find((p) => p.id === productId)?.is_personalizable),
        }]
      });
    }
  }

  /** Changer la quantité d'un article sélectionné */
  function updateQuantity(productId, quantity) {
    setForm({
      ...form,
      selectedItems: form.selectedItems.map(i =>
        i.product_id === productId ? { ...i, quantity: Math.max(1, quantity) } : i
      )
    });
  }

  /** Toggle is_replaceable sur un article */
  function toggleReplaceable(productId) {
    setForm({
      ...form,
      selectedItems: form.selectedItems.map(i =>
        i.product_id === productId
          ? { ...i, is_replaceable: !i.is_replaceable, replacements: !i.is_replaceable ? [] : i.replacements }
          : i
      )
    });
  }

  /** Toggle « personnalisable » : le client pourra écrire sa personnalisation pour cet article */
  function togglePersonalizable(key) {
    setForm((prev) => ({
      ...prev,
      selectedItems: prev.selectedItems.map((i) =>
        itemKey(i) === key ? { ...i, is_personalizable: !i.is_personalizable } : i
      ),
    }));
  }

  /** Toggle un produit de remplacement pour un article remplaçable */
  function toggleReplacement(productId, replacementProductId) {
    setForm({
      ...form,
      selectedItems: form.selectedItems.map(i => {
        if (i.product_id !== productId) return i;
        const has = i.replacements.includes(replacementProductId);
        return {
          ...i,
          replacements: has
            ? i.replacements.filter(id => id !== replacementProductId)
            : [...i.replacements, replacementProductId]
        };
      })
    });
  }

  /** Vérifier si un produit est sélectionné */
  function isSelected(productId) {
    return form.selectedItems.some((i) => !i.is_custom && i.product_id === productId);
  }

  function itemKey(item) {
    if (item.item_id) return `id-${item.item_id}`;
    if (item.is_custom) return item.temp_id || `custom-${item.custom_name}`;
    return `p-${item.product_id}`;
  }

  function addCustomItem() {
    const name = customDraft.name.trim();
    if (!name) {
      setError("Indiquez le nom de l'article hors catalogue");
      return;
    }
    setForm({
      ...form,
      selectedItems: [
        ...form.selectedItems,
        {
          is_custom: true,
          temp_id: `temp-${Date.now()}`,
          custom_name: name,
          custom_image: customDraft.image || "",
          quantity: 1,
          is_replaceable: false,
          is_personalizable: false,
          replacements: [],
        },
      ],
    });
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
  }

  function removeCustomItem(key) {
    setForm({
      ...form,
      selectedItems: form.selectedItems.filter((i) => itemKey(i) !== key),
    });
  }

  function updateCustomQuantity(key, quantity) {
    setForm({
      ...form,
      selectedItems: form.selectedItems.map((i) =>
        itemKey(i) === key ? { ...i, quantity: Math.max(1, quantity) } : i
      ),
    });
  }

  async function handleCustomImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomDraft((d) => ({ ...d, uploading: true }));
    const formDataUpload = new FormData();
    formDataUpload.append("image", file);
    try {
      const token = localStorage.getItem("rassoul_admin_token");
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formDataUpload,
      });
      const data = await res.json();
      if (data.success) {
        setCustomDraft((d) => ({ ...d, image: data.imageUrl, uploading: false }));
      } else {
        setCustomDraft((d) => ({ ...d, uploading: false }));
        alert(data.message || "Erreur lors de l'upload");
      }
    } catch {
      setCustomDraft((d) => ({ ...d, uploading: false }));
      alert("Erreur lors de l'upload de l'image");
    }
  }

  function serializeItemPayload(selItem) {
    if (selItem.is_custom) {
      return {
        custom_name: selItem.custom_name,
        custom_image: selItem.custom_image || null,
        quantity: selItem.quantity || 1,
        is_personalizable: Boolean(selItem.is_personalizable),
      };
    }
    return {
      product_id: selItem.product_id,
      quantity: selItem.quantity,
      is_replaceable: selItem.is_replaceable,
      is_personalizable: Boolean(selItem.is_personalizable),
      replacements: selItem.replacements,
    };
  }

  /** Sauvegarder la box (créer ou modifier) */
  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      const token = localStorage.getItem("rassoul_admin_token");

      if (editingBox) {
        const payload = {
          name: form.name,
          description: form.description || null,
          price: parseInt(form.price, 10) || 0,
          image: form.image || null,
          active: form.active,
          is_customizable: form.is_customizable,
          vip_product_id: form.vip_product_id ? Number(form.vip_product_id) : null,
        };

        const res = await fetch(`/api/gift-boxes/${editingBox.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!data.success) {
          setError(data.message || "Erreur lors de la modification");
          return;
        }

        const existingItems = editingBox.items || [];
        const keepIds = new Set(
          form.selectedItems.filter((i) => i.item_id).map((i) => i.item_id)
        );

        for (const item of existingItems) {
          if (!keepIds.has(item.item_id)) {
            await fetch(`/api/gift-boxes/${editingBox.id}/items/${item.item_id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        }

        for (const selItem of form.selectedItems) {
          if (selItem.item_id) {
            await fetch(`/api/gift-boxes/${editingBox.id}/items/${selItem.item_id}`, {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(serializeItemPayload(selItem)),
            });
          } else {
            await fetch(`/api/gift-boxes/${editingBox.id}/items`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(serializeItemPayload(selItem)),
            });
          }
        }
      } else {
        const payload = {
          name: form.name,
          description: form.description || null,
          price: parseInt(form.price, 10) || 0,
          image: form.image || null,
          active: form.active,
          is_customizable: form.is_customizable,
          vip_product_id: form.vip_product_id ? Number(form.vip_product_id) : null,
          items: form.selectedItems.map(serializeItemPayload),
        };

        const res = await fetch("/api/gift-boxes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!data.success) {
          setError(data.message || "Erreur lors de la création");
          return;
        }
      }

      closeModal();
      await loadGiftBoxes();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  /** Supprimer une box */
  async function handleDelete(box) {
    if (!confirm(`Supprimer la box "${box.name}" ?`)) return;
    try {
      const token = localStorage.getItem("rassoul_admin_token");
      await fetch(`/api/gift-boxes/${box.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      await loadGiftBoxes();
    } catch (err) {
      alert(err.message);
    }
  }

  /** Upload image pour la box */
  async function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const formDataUpload = new FormData();
    formDataUpload.append("image", file);
    try {
      const token = localStorage.getItem("rassoul_admin_token");
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formDataUpload
      });
      const data = await res.json();
      if (data.success) {
        setForm({ ...form, image: data.imageUrl });
      } else {
        alert(data.message || "Erreur lors de l'upload");
      }
    } catch (err) {
      alert("Erreur lors de l'upload de l'image");
    }
  }

  /** Formater un prix en FCFA */
  function fmtPrice(n) {
    return (n || 0).toLocaleString("fr-FR") + " FCFA";
  }

  /** Somme des prix des articles sélectionnés (pour info) */
  const itemsTotal = form.selectedItems.reduce((sum, item) => {
    const product = products.find(p => p.id === item.product_id);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  /** Produits actifs (pas déjà sélectionnés) disponibles pour remplacement */
  const activeProducts = products.filter(p => p.active);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#0a0a0a] flex items-center gap-2">
            <Gift size={22} className="text-[#D7A12B]" />
            Box Cadeau
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Créer des boxes cadeaux composées d&apos;articles
          </p>
        </div>
        <button
          onClick={handleNew}
          className="px-4 py-2 bg-[#D7A12B] text-[#0a0a0a] font-semibold text-sm uppercase tracking-wider rounded-lg hover:bg-[#E8B945] transition-all duration-300"
        >
          + Nouvelle Box
        </button>
      </div>

      {/* Liste des boxes */}
      {loading ? (
        <div className="text-center py-12 text-neutral-500">Chargement...</div>
      ) : giftBoxes.length === 0 ? (
        <div className="text-center py-16 text-neutral-400">
          <Gift size={40} className="mx-auto mb-3 opacity-50" />
          <p>Aucune box cadeau pour le moment</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {giftBoxes.map((box) => (
            <motion.div
              key={box.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`admin-card border rounded-xl p-5 transition-colors ${
                box.active
                  ? "border-[#D7A12B]/20 hover:border-[#D7A12B]/40"
                  : "border-black/[0.08] opacity-60"
              }`}
            >
              <div className="flex items-start gap-4">
                {/* Image */}
                {box.image ? (
                  <img
                    src={box.image}
                    alt={box.name}
                    className="w-20 h-20 rounded-lg object-cover border border-black/[0.12]"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg admin-thumb flex items-center justify-center border border-black/[0.12]">
                    <Gift size={24} className="text-neutral-400" />
                  </div>
                )}

                {/* Infos */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-[#0a0a0a] text-lg">{box.name}</h3>
                    {box.is_customizable && (
                      <span className="text-[10px] uppercase tracking-wider bg-[#D7A12B]/20 text-[#D7A12B] px-2 py-0.5 rounded">
                        Remplaçable
                      </span>
                    )}
                    {box.vip_product && (
                      <span className="text-[10px] uppercase tracking-wider bg-[#0a0a0a] text-[#D7A12B] px-2 py-0.5 rounded">
                        ★ Boîte VIP : {box.vip_product.title}
                      </span>
                    )}
                    {!box.active && (
                      <span className="text-[10px] uppercase tracking-wider bg-red-500/20 text-red-400 px-2 py-0.5 rounded">
                        Inactif
                      </span>
                    )}
                  </div>
                  {box.description && (
                    <p className="text-sm text-neutral-500 mb-2">{box.description}</p>
                  )}
                  <p className="text-[#D7A12B] font-semibold text-lg">{fmtPrice(box.price)}</p>

                  {/* Articles de la box */}
                  {box.items?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {box.items.map((item) => (
                        <span
                          key={item.item_id}
                          className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
                            item.is_replaceable
                              ? "bg-[#D7A12B]/15 text-[#D7A12B] border border-[#D7A12B]/30"
                              : "admin-badge-muted"
                          }`}
                        >
                          {(item.image || item.custom_image) ? (
                            <img
                              src={item.image || item.custom_image}
                              alt=""
                              className="w-4 h-4 rounded-full object-cover"
                            />
                          ) : (
                            <Package size={10} />
                          )}
                          {item.title || item.custom_name}
                          {item.is_custom && (
                            <span className="text-[9px] uppercase tracking-wider text-neutral-400">libre</span>
                          )}
                          {item.quantity > 1 && <span className="text-[#D7A12B]">x{item.quantity}</span>}
                          {item.is_replaceable && <span className="ml-1">↔</span>}
                          {item.is_personalizable && <span className="ml-1" title="Personnalisable">✎</span>}
                        </span>
                      ))}
                    </div>
                  )}
                  {(!box.items || box.items.length === 0) && (
                    <p className="mt-2 text-xs text-neutral-400">Aucun article dans cette box</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => handleEdit(box)}
                    className="px-3 py-1.5 bg-[#D7A12B]/20 text-[#D7A12B] text-sm rounded-lg hover:bg-[#D7A12B]/30 transition-colors"
                  >
                    Modifier
                  </button>
                  <button
                    onClick={() => handleDelete(box)}
                    className="px-3 py-1.5 bg-red-500/20 text-red-400 text-sm rounded-lg hover:bg-red-500/30 transition-colors"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* ---- Modal Créer/Modifier Box avec personnalisation ---- */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 flex items-start justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="admin-card border border-[#D7A12B]/20 rounded-2xl p-6 w-full max-w-2xl my-8"
          >
            <h2 className="font-serif text-xl text-[#0a0a0a] mb-6">
              {editingBox ? "Modifier la box" : "Nouvelle box cadeau"}
            </h2>

            <form onSubmit={handleSave} className="space-y-5">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                  {error}
                </div>
              )}

              {/* Nom + Prix en ligne */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="admin-label">Nom de la box *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    placeholder="Ex : Box Prestige"
                    className="admin-input"
                  />
                </div>
                <div>
                  <label className="admin-label">Prix du box (FCFA) *</label>
                  <input
                    type="number"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                    min="0"
                    placeholder="Prix défini par l'admin"
                    className="admin-input"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="admin-label">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  placeholder="Description de la box cadeau"
                  className="admin-input resize-none"
                />
              </div>

              <div>
                <label className="admin-label">Image de la box</label>
                <div className="flex items-center gap-4">
                  {form.image && (
                    <img
                      src={form.image}
                      alt="Aperçu"
                      className="w-16 h-16 rounded-lg object-cover border border-black/[0.12]"
                    />
                  )}
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      onChange={handleImageUpload}
                      className="w-full text-sm text-neutral-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#D7A12B] file:text-[#0a0a0a] hover:file:bg-[#E8B945] file:cursor-pointer"
                    />
                    <p className="text-[10px] text-neutral-400 mt-1">JPEG, PNG, GIF, WebP — Max 5MB</p>
                  </div>
                </div>
                {form.image && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, image: "" })}
                    className="mt-2 text-xs text-red-400 hover:text-red-300"
                  >
                    Supprimer l'image
                  </button>
                )}
              </div>

              {/* ---- Sélection des articles ---- */}
              <div className="border border-black/[0.08] rounded-xl p-4 bg-neutral-50/50">
                <div className="flex items-center justify-between mb-3">
                  <label className="admin-label mb-0">Choisir les articles de la box</label>
                  <span className="text-xs text-neutral-500">
                    {form.selectedItems.length} article{form.selectedItems.length !== 1 ? "s" : ""} sélectionné{form.selectedItems.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {/* Info prix total des articles vs prix du box */}
                {form.selectedItems.length > 0 && (
                  <div className="mb-3 p-3 bg-neutral-50 rounded-lg text-xs">
                    <div className="flex justify-between text-neutral-500">
                      <span>Valeur totale des articles :</span>
                      <span>{fmtPrice(itemsTotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#D7A12B] font-semibold mt-1">
                      <span>Prix du box :</span>
                      <span>{fmtPrice(parseInt(form.price) || 0)}</span>
                    </div>
                  </div>
                )}

                {/* Articles hors catalogue déjà ajoutés */}
                {form.selectedItems.filter((i) => i.is_custom).length > 0 && (
                  <div className="mb-3 space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-400">
                      Articles hors catalogue
                    </p>
                    {form.selectedItems.filter((i) => i.is_custom).map((item) => {
                      const key = itemKey(item);
                      return (
                        <div
                          key={key}
                          className="flex items-center gap-3 px-4 py-3 rounded-lg border bg-[#D7A12B]/10 border-[#D7A12B]/40"
                        >
                          {item.custom_image ? (
                            <img
                              src={item.custom_image}
                              alt={item.custom_name}
                              className="w-10 h-10 rounded object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded admin-thumb flex items-center justify-center">
                              <Package size={14} className="text-neutral-400" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-[#0a0a0a] truncate">{item.custom_name}</p>
                            <p className="text-[10px] text-neutral-500">Hors catalogue</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateCustomQuantity(key, (item.quantity || 1) - 1)}
                              className="w-7 h-7 bg-neutral-100 text-neutral-700 rounded text-sm hover:bg-neutral-200"
                            >
                              -
                            </button>
                            <span className="text-sm text-[#0a0a0a] w-6 text-center">{item.quantity || 1}</span>
                            <button
                              type="button"
                              onClick={() => updateCustomQuantity(key, (item.quantity || 1) + 1)}
                              className="w-7 h-7 bg-neutral-100 text-neutral-700 rounded text-sm hover:bg-neutral-200"
                            >
                              +
                            </button>
                          </div>
                          <button
                                  type="button"
                                  onClick={() => togglePersonalizable(key)}
                                  className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-semibold transition-colors ${
                                    item?.is_personalizable
                                      ? "bg-[#D7A12B] text-[#0a0a0a]"
                                      : "bg-neutral-100 text-neutral-400 hover:bg-neutral-200"
                                  }`}
                                  title="Le client pourra écrire sa personnalisation pour cet article (prénom, date, message…)"
                                >
                                  ✎ Personnalisable
                                </button>
                          <button
                            type="button"
                            onClick={() => removeCustomItem(key)}
                            className="p-1.5 text-red-400 hover:text-red-300"
                            title="Retirer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Ajouter un article hors catalogue */}
                <div className="mb-4 p-3 rounded-lg border border-dashed border-black/[0.12] bg-white space-y-3">
                  <p className="text-xs font-medium text-[#0a0a0a]">
                    Ajouter un article qui n&apos;est pas dans la liste
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
                    <input
                      type="text"
                      value={customDraft.name}
                      onChange={(e) => setCustomDraft({ ...customDraft, name: e.target.value })}
                      placeholder="Nom de l'article"
                      className="admin-input"
                    />
                    <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-black/[0.12] bg-neutral-50 text-xs text-neutral-700 cursor-pointer hover:bg-neutral-100">
                      {customDraft.uploading ? "Upload…" : customDraft.image ? "Changer la photo" : "Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleCustomImageUpload}
                        disabled={customDraft.uploading}
                      />
                    </label>
                  </div>
                  {customDraft.image && (
                    <div className="flex items-center gap-3">
                      <img
                        src={customDraft.image}
                        alt="Aperçu"
                        className="w-12 h-12 rounded object-cover border border-black/[0.08]"
                      />
                      <button
                        type="button"
                        onClick={() => setCustomDraft({ ...customDraft, image: "" })}
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        Retirer la photo
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={addCustomItem}
                    className="px-3 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800"
                  >
                    + Ajouter cet article
                  </button>
                </div>

                {products.length === 0 ? (
                  <p className="text-sm text-neutral-400 py-4 text-center">
                    Aucun produit catalogue. Vous pouvez quand même ajouter des articles hors liste ci-dessus.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {activeProducts.map((product) => {
                      const selected = isSelected(product.id);
                      const selItem = form.selectedItems.find(i => i.product_id === product.id);
                      return (
                        <div key={product.id}>
                          {/* Ligne produit principal */}
                          <div
                            onClick={() => toggleProduct(product.id)}
                            className={`flex items-center gap-3 px-4 py-3 rounded-lg border cursor-pointer transition-colors ${
                              selected
                                ? "bg-[#D7A12B]/10 border-[#D7A12B]/40"
                                : "bg-neutral-50 border-black/[0.12] hover:border-black/[0.18]"
                            }`}
                          >
                            {/* Checkbox custom */}
                            <div className={`w-5 h-5 rounded border flex items-center justify-center flex-shrink-0 ${
                              selected ? "bg-[#D7A12B] border-[#D7A12B]" : "border-black/[0.15] bg-white"
                            }`}>
                              {selected && <Check size={14} className="text-[#0a0a0a]" />}
                            </div>

                            {/* Image produit */}
                            {product.image ? (
                              <img src={product.image} alt={product.title} className="w-10 h-10 rounded object-cover" />
                            ) : (
                              <div className="w-10 h-10 rounded admin-thumb flex items-center justify-center">
                                <Package size={14} className="text-neutral-400" />
                              </div>
                            )}

                            {/* Infos produit */}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-[#0a0a0a] truncate">{product.title}</p>
                              <p className="text-xs text-neutral-500">{fmtPrice(product.price)}</p>
                            </div>

                            {/* Quantité + Remplaçable (si sélectionné) */}
                            {selected && (
                              <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                                {/* Quantité */}
                                <div className="flex items-center gap-1">
                                  <button type="button" onClick={() => updateQuantity(product.id, (selItem?.quantity || 1) - 1)}
                                    className="w-7 h-7 bg-neutral-100 text-neutral-700 rounded text-sm hover:bg-neutral-200">-</button>
                                  <span className="text-sm text-[#0a0a0a] w-6 text-center">{selItem?.quantity || 1}</span>
                                  <button type="button" onClick={() => updateQuantity(product.id, (selItem?.quantity || 1) + 1)}
                                    className="w-7 h-7 bg-neutral-100 text-neutral-700 rounded text-sm hover:bg-neutral-200">+</button>
                                </div>

                                {/* Personnalisable : le client écrit sa personnalisation */}
                                <button
                                  type="button"
                                  onClick={() => togglePersonalizable(itemKey(selItem))}
                                  className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-semibold transition-colors ${
                                    selItem?.is_personalizable
                                      ? "bg-[#D7A12B] text-[#0a0a0a]"
                                      : "bg-neutral-100 text-neutral-400 hover:bg-neutral-200"
                                  }`}
                                  title="Le client pourra écrire sa personnalisation pour cet article (prénom, date, message…)"
                                >
                                  ✎ Personnalisable
                                </button>

                                {/* Checkbox remplaçable (visible si box personnalisable) */}
                                {form.is_customizable && (
                                  <button
                                    type="button"
                                    onClick={() => toggleReplaceable(product.id)}
                                    className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-semibold transition-colors ${
                                      selItem?.is_replaceable
                                        ? "bg-[#D7A12B] text-[#0a0a0a]"
                                        : "bg-neutral-100 text-neutral-400 hover:bg-neutral-200"
                                    }`}
                                    title="Cet article peut être remplacé par le client"
                                  >
                                    ↔ Remplaçable
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* ---- Sous-section : produits de remplacement ---- */}
                          {selected && selItem?.is_replaceable && form.is_customizable && (
                            <div className="ml-8 mt-1 mb-2 border-l-2 border-[#D7A12B]/30 pl-3">
                              <p className="text-[10px] uppercase tracking-wider text-[#D7A12B]/60 mb-2">
                                <ArrowRight size={10} className="inline mr-1" />
                                Produits pouvant remplacer "{product.title}"
                              </p>
                              <div className="space-y-1 max-h-40 overflow-y-auto">
                                {activeProducts
                                  .filter(p => p.id !== product.id)
                                  .map((rp) => {
                                    const isReplacement = selItem.replacements.includes(rp.id);
                                    return (
                                      <div
                                        key={rp.id}
                                        onClick={() => toggleReplacement(product.id, rp.id)}
                                        className={`flex items-center gap-2 px-3 py-2 rounded border cursor-pointer transition-colors text-xs ${
                                          isReplacement
                                            ? "bg-[#D7A12B]/10 border-[#D7A12B]/30"
                                            : "bg-neutral-50 border-black/[0.12] hover:border-black/[0.18]"
                                        }`}
                                      >
                                        <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                                          isReplacement ? "bg-[#D7A12B] border-[#D7A12B]" : "border-black/[0.15] bg-white"
                                        }`}>
                                          {isReplacement && <Check size={10} className="text-[#0a0a0a]" />}
                                        </div>
                                        {rp.image ? (
                                          <img src={rp.image} alt={rp.title} className="w-7 h-7 rounded object-cover" />
                                        ) : (
                                          <div className="w-7 h-7 rounded admin-thumb flex items-center justify-center">
                                            <Package size={10} className="text-neutral-400" />
                                          </div>
                                        )}
                                        <span className="text-[#0a0a0a] truncate flex-1">{rp.title}</span>
                                        <span className="text-neutral-500">{fmtPrice(rp.price)}</span>
                                      </div>
                                    );
                                  })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Emballage : boîte VIP imposée ou choix du client */}
              <div>
                <label className="admin-label">Emballage</label>
                <select
                  value={form.vip_product_id}
                  onChange={(e) => setForm({ ...form, vip_product_id: e.target.value })}
                  className="admin-input"
                >
                  <option value="">Au choix du client (boîte simple ou boîte VIP)</option>
                  {vipProducts.map((vp) => (
                    <option key={vp.id} value={String(vp.id)}>
                      Boîte VIP imposée : {vp.title}
                      {vp.active === false ? " (inactive)" : ""}
                    </option>
                  ))}
                </select>
                {form.vip_product_id ? (
                  <p className="mt-1.5 text-[11px] text-neutral-500">
                    Le client ne choisit pas l&apos;emballage : cette boîte VIP est livrée avec la box.
                    Le prix de la box doit l&apos;inclure (aucun supplément n&apos;est ajouté).
                  </p>
                ) : vipProducts.length === 0 ? (
                  <p className="mt-1.5 text-[11px] text-neutral-500">
                    Aucune boîte VIP : créez-les dans Produits, catégorie « Boîtes VIP ».
                  </p>
                ) : null}
              </div>

              {/* Box personnalisable + Statut en ligne */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="admin-label">Articles remplaçables</label>
                  <select
                    value={form.is_customizable ? "true" : "false"}
                    onChange={(e) => setForm({ ...form, is_customizable: e.target.value === "true" })}
                    className="admin-input"
                  >
                    <option value="false">Non</option>
                    <option value="true">Oui — le client peut remplacer des articles</option>
                  </select>
                </div>
                <div>
                  <label className="admin-label">Statut</label>
                  <select
                    value={form.active ? "true" : "false"}
                    onChange={(e) => setForm({ ...form, active: e.target.value === "true" })}
                    className="admin-input"
                  >
                    <option value="true">Actif</option>
                    <option value="false">Inactif</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 py-3 bg-neutral-100 text-neutral-700 font-semibold text-sm rounded-lg hover:bg-neutral-200 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 bg-[#D7A12B] text-[#0a0a0a] font-semibold text-sm rounded-lg hover:bg-[#E8B945] disabled:opacity-50 transition-colors"
                >
                  {saving ? "Enregistrement..." : editingBox ? "Modifier" : "Créer"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
