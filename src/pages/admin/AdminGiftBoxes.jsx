/**
 * Page Admin Box Cadeau — /admin/gift-boxes
 *
 * CRUD complet des boxes cadeaux avec :
 * - Liste des boxes avec leurs articles
 * - Modal de création/édition avec sélection des articles (checkboxes)
 * - Box personnalisable : pour chaque article, choix proposés (couleur, taille…)
 *   et remplaçants ; articles en option que le client peut ajouter
 * - Upload d'image pour la box
 */

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { Trash2, Gift, Package, Check, ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { isVipProduct } from "../../constants/categories";
import BoxItemChoices, {
  ChoiceAdder,
  VariantEditor,
  newChoiceId,
  replacementPrices,
} from "../../components/admin/BoxItemChoices";
import BoxArticleSettings from "../../components/admin/BoxArticleSettings";

/** Article renvoyé par l'API → état du formulaire */
function itemFromApi(item) {
  const isCustom = Boolean(item.is_custom) || !item.product_id;
  return {
    key: `id-${item.item_id}`,
    item_id: item.item_id,
    is_custom: isCustom,
    ...(isCustom
      ? {
          custom_name: item.custom_name || item.title || "",
          custom_image: item.custom_image || item.image || "",
        }
      : { product_id: item.product_id }),
    quantity: item.quantity || 1,
    is_addon: Boolean(item.is_addon),
    addon_price: item.addon_price || 0,
    is_replaceable: Boolean(item.is_replaceable),
    is_personalizable: Boolean(item.is_personalizable),
    replacements: (item.replacements || []).map((r) => r.product_id),
    replacement_prices: replacementPrices(item.replacements),
    alternatives: item.alternatives || [],
    variants: item.variants || [],
  };
}

/** Nouvel article ajouté dans le formulaire */
function newItem(fields) {
  return {
    key: newChoiceId(),
    quantity: 1,
    is_addon: false,
    addon_price: 0,
    is_replaceable: false,
    is_personalizable: false,
    replacements: [],
    alternatives: [],
    variants: [],
    ...fields,
  };
}

function serializeItemPayload(item) {
  return {
    ...(item.is_custom
      ? { custom_name: item.custom_name, custom_image: item.custom_image || null }
      : { product_id: item.product_id }),
    quantity: item.quantity || 1,
    is_addon: Boolean(item.is_addon),
    addon_price: Number(item.addon_price) || 0,
    is_replaceable: Boolean(item.is_replaceable),
    is_personalizable: Boolean(item.is_personalizable),
    replacements: item.replacements,
    replacement_prices: item.replacement_prices || {},
    alternatives: item.alternatives,
    variants: item.variants,
  };
}

/** « 3 choix · remplaçable » */
function choicesSummary(item) {
  const count = item.variants.reduce((sum, g) => sum + g.options.length, 0);
  return [count ? `${count} choix` : null, item.is_replaceable ? "remplaçable" : null]
    .filter(Boolean)
    .join(" · ");
}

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
  const [variantTypes, setVariantTypes] = useState([]);
  /* Article dont le panneau de réglages est ouvert */
  const [openKey, setOpenKey] = useState(null);
  /* Écran « Régler par article » : un réglage pour tous les box */
  const [byArticle, setByArticle] = useState(false);

  /* État du formulaire box avec personnalisation */
  const emptyForm = {
    name: "", description: "", price: "", image: "", active: true,
    is_customizable: false,
    // Texte que le client peut faire inscrire sur le box : désactivé par défaut
    allow_text: false,
    text_price: "",
    // Boîte VIP imposée (id produit catégorie « boites-vip ») — "" = au choix du client
    vip_product_id: "",
    // Voir newItem() : articles inclus (selectedItems) et articles en option (addons)
    selectedItems: [],
    addons: []
  };
  const [form, setForm] = useState(emptyForm);

  /* Charger les boxes et les produits */
  async function loadGiftBoxes({ quiet = false } = {}) {
    if (!quiet) setLoading(true);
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

  async function loadVariantTypes() {
    try {
      const res = await fetch("/api/variant-types", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      setVariantTypes(data.variant_types || []);
    } catch (err) {
      console.error("Erreur chargement types de variantes:", err);
    }
  }

  useEffect(() => { loadGiftBoxes(); loadProducts(); loadVariantTypes(); }, []);

  /* Boîtes VIP disponibles (produits de la catégorie « Boîtes VIP ») */
  const vipProducts = useMemo(() => products.filter((p) => isVipProduct(p)), [products]);

  /** Ouvrir modal pour créer une box */
  function handleNew() {
    setEditingBox(null);
    setForm({ ...emptyForm });
    setOpenKey(null);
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
      allow_text: Boolean(box.allow_text),
      text_price: box.text_price ? String(box.text_price) : "",
      vip_product_id: box.vip_product_id ? String(box.vip_product_id) : "",
      selectedItems: (box.items || []).map(itemFromApi),
      addons: (box.addons || []).map(itemFromApi),
    });
    setOpenKey(null);
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
    setShowModal(true);
  }

  /** Fermer le modal */
  function closeModal() {
    setShowModal(false);
    setEditingBox(null);
    setForm({ ...emptyForm });
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
  }

  /** Modifier un article inclus ou en option */
  function updateItem(key, patch) {
    const apply = (list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i));
    setForm((prev) => ({ ...prev, selectedItems: apply(prev.selectedItems), addons: apply(prev.addons) }));
  }

  function removeItem(key) {
    const apply = (list) => list.filter((i) => i.key !== key);
    setForm((prev) => ({ ...prev, selectedItems: apply(prev.selectedItems), addons: apply(prev.addons) }));
  }

  /** Cocher / décocher un produit du catalogue dans la composition */
  function toggleProduct(productId) {
    const exists = form.selectedItems.find((i) => i.product_id === productId);
    if (exists) {
      removeItem(exists.key);
      return;
    }
    setForm((prev) => ({
      ...prev,
      selectedItems: [
        ...prev.selectedItems,
        newItem({ product_id: productId }),
      ],
    }));
  }

  function isSelected(productId) {
    return form.selectedItems.some((i) => i.product_id === productId);
  }

  function isAddon(productId) {
    return form.addons.some((i) => i.product_id === productId);
  }

  function addCustomItem() {
    const name = customDraft.name.trim();
    if (!name) {
      setError("Indiquez le nom de l'article hors catalogue");
      return;
    }
    setForm((prev) => ({
      ...prev,
      selectedItems: [
        ...prev.selectedItems,
        newItem({ is_custom: true, custom_name: name, custom_image: customDraft.image || "" }),
      ],
    }));
    setCustomDraft({ name: "", image: "", uploading: false });
    setError("");
  }

  function addAddon(fields) {
    setForm((prev) => ({ ...prev, addons: [...prev.addons, newItem({ ...fields, is_addon: true })] }));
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

  async function apiSend(url, method, body) {
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("rassoul_admin_token")}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Erreur lors de l'enregistrement");
    return data;
  }

  /** Sauvegarder la box (créer ou modifier) */
  async function handleSave(e) {
    e.preventDefault();
    setError("");

    /* Choix saisi mais pas encore ajouté : ne pas le perdre en silence */
    const pending = [...e.currentTarget.querySelectorAll("[data-pending-choice]")].find((input) =>
      input.value.trim()
    );
    if (pending) {
      setError(`Cliquez sur « Ajouter » pour garder « ${pending.value.trim()} », ou effacez le champ.`);
      pending.focus();
      return;
    }

    setSaving(true);
    const payload = {
      name: form.name,
      description: form.description || null,
      price: parseInt(form.price, 10) || 0,
      image: form.image || null,
      active: form.active,
      is_customizable: form.is_customizable,
      allow_text: form.allow_text,
      text_price: form.allow_text ? parseInt(form.text_price, 10) || 0 : 0,
      vip_product_id: form.vip_product_id ? Number(form.vip_product_id) : null,
    };
    const allItems = [...form.selectedItems, ...form.addons];

    try {
      if (editingBox) {
        const base = `/api/gift-boxes/${editingBox.id}`;
        await apiSend(base, "PUT", payload);

        /* Retraits d'abord : un produit peut passer des articles inclus aux options */
        const keepIds = new Set(allItems.map((i) => i.item_id).filter(Boolean));
        for (const item of [...(editingBox.items || []), ...(editingBox.addons || [])]) {
          if (!keepIds.has(item.item_id)) {
            await apiSend(`${base}/items/${item.item_id}`, "DELETE");
          }
        }

        for (const item of allItems) {
          if (item.item_id) {
            await apiSend(`${base}/items/${item.item_id}`, "PUT", serializeItemPayload(item));
          } else {
            const data = await apiSend(`${base}/items`, "POST", serializeItemPayload(item));
            /* Mémorisé pour ne pas le recréer si l'enregistrement est relancé */
            updateItem(item.key, { item_id: data.item.id });
          }
        }
      } else {
        await apiSend("/api/gift-boxes", "POST", {
          ...payload,
          items: allItems.map(serializeItemPayload),
        });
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

  /** Produits actifs disponibles (composition, remplacement, options) */
  const activeProducts = products.filter(p => p.active);

  /** Même article déjà réglé dans un autre box, pour recopier ses choix */
  function findSimilar(title) {
    const wanted = title.trim().toLowerCase();
    for (const box of giftBoxes) {
      if (box.id === editingBox?.id) continue;
      const item = [...(box.items || []), ...(box.addons || [])].find(
        (i) =>
          String(i.title || "").trim().toLowerCase() === wanted &&
          (i.variants?.length || i.is_replaceable)
      );
      if (item) return { boxName: box.name, item };
    }
    return null;
  }

  /** Carte d'un article (inclus ou en option) avec ses réglages */
  function renderItem(item) {
    const product = item.is_custom ? null : products.find((p) => p.id === item.product_id);
    const title = item.is_custom ? item.custom_name : product?.title || `Produit #${item.product_id}`;
    const image = item.is_custom ? item.custom_image : product?.image;
    const open = openKey === item.key;
    const summary = choicesSummary(item);
    const stepClass = "w-7 h-7 bg-neutral-100 text-neutral-700 rounded text-sm hover:bg-neutral-200";

    return (
      <div key={item.key} className="px-3 py-3 rounded-lg border bg-[#D7A12B]/[0.07] border-[#D7A12B]/30">
        <div className="flex items-center gap-3">
          {image ? (
            <img src={image} alt="" className="w-10 h-10 rounded object-cover" />
          ) : (
            <div className="w-10 h-10 rounded admin-thumb flex items-center justify-center">
              <Package size={14} className="text-neutral-400" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#0a0a0a] truncate">{title}</p>
            <p className="text-[10px] text-neutral-500">
              {item.is_custom ? "Hors catalogue" : "Catalogue"}
              {summary && ` · ${summary}`}
            </p>
          </div>
          <button type="button" onClick={() => removeItem(item.key)}
            className="p-1.5 text-red-400 hover:text-red-300 flex-shrink-0" title="Retirer" aria-label={`Retirer ${title}`}>
            <Trash2 size={14} />
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap mt-2">
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Diminuer la quantité" className={stepClass}
              onClick={() => updateItem(item.key, { quantity: Math.max(1, item.quantity - 1) })}>-</button>
            <span className="text-sm text-[#0a0a0a] w-6 text-center">{item.quantity}</span>
            <button type="button" aria-label="Augmenter la quantité" className={stepClass}
              onClick={() => updateItem(item.key, { quantity: item.quantity + 1 })}>+</button>
          </div>

          {item.is_addon && (
            <label className="flex items-center gap-1 text-[11px] text-neutral-500">
              Prix
              <input
                type="number"
                min="0"
                value={item.addon_price}
                onChange={(e) => updateItem(item.key, { addon_price: e.target.value })}
                className="w-24 px-2 py-1 bg-white border border-black/[0.12] rounded text-xs text-[#0a0a0a]"
              />
              F
            </label>
          )}

          <button
            type="button"
            onClick={() => updateItem(item.key, { is_personalizable: !item.is_personalizable })}
            aria-pressed={item.is_personalizable}
            className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-semibold ${
              item.is_personalizable
                ? "bg-[#D7A12B] text-[#0a0a0a]"
                : "bg-neutral-100 text-neutral-400 hover:bg-neutral-200"
            }`}
            title="Le client pourra écrire sa personnalisation pour cet article (prénom, date, message…)"
          >
            ✎ Texte
          </button>

          {form.is_customizable && (
            <button
              type="button"
              onClick={() => setOpenKey(open ? null : item.key)}
              aria-expanded={open}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] uppercase tracking-wider font-semibold bg-[#0a0a0a] text-[#D7A12B]"
            >
              <SlidersHorizontal size={11} />
              {item.is_addon ? "Choix" : "Choix & remplacement"}
              {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          )}

        </div>

        {open && form.is_customizable && (
          item.is_addon ? (
            <div className="mt-3 pt-3 border-t border-black/[0.08]">
              <VariantEditor
                groups={item.variants}
                variantTypes={variantTypes}
                onChange={(variants) => updateItem(item.key, { variants })}
              />
            </div>
          ) : (
            <BoxItemChoices
              item={item}
              product={product}
              similar={findSimilar(title)}
              variantTypes={variantTypes}
              products={activeProducts}
              searchHint={title}
              onChange={(patch) => updateItem(item.key, patch)}
            />
          )
        )}
      </div>
    );
  }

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
        <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setByArticle((v) => !v)}
          aria-pressed={byArticle}
          className="px-4 py-2 border border-[#D7A12B] text-[#8B6914] font-semibold text-sm uppercase tracking-wider rounded-lg hover:bg-[#D7A12B]/10"
        >
          {byArticle ? "Voir les box" : "Régler par article"}
        </button>
        <button
          onClick={handleNew}
          className="px-4 py-2 bg-[#D7A12B] text-[#0a0a0a] font-semibold text-sm uppercase tracking-wider rounded-lg hover:bg-[#E8B945] transition-all duration-300"
        >
          + Nouvelle Box
        </button>
        </div>
      </div>

      {byArticle && (
        <BoxArticleSettings
          giftBoxes={giftBoxes}
          products={products.filter((p) => p.active)}
          variantTypes={variantTypes}
          onSaved={() => loadGiftBoxes({ quiet: true })}
        />
      )}

      {/* Liste des boxes (reste montée pendant un rechargement de l'écran par article) */}
      {byArticle ? null : loading ? (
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
                        Personnalisable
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
                          {item.is_personalizable && <span className="ml-1" title="Texte personnalisable">✎</span>}
                          {item.variants?.length > 0 && <span className="ml-1" title="Choix proposés">⚙</span>}
                        </span>
                      ))}
                    </div>
                  )}
                  {box.addons?.length > 0 && (
                    <p className="mt-2 text-xs text-neutral-500">
                      En option : {box.addons.map((a) => a.title).join(", ")}
                    </p>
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

              {/* Box personnalisable + Statut en ligne */}
              <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-4">
                <div>
                  <label className="admin-label">Personnalisable par le client</label>
                  <select
                    value={form.is_customizable ? "true" : "false"}
                    onChange={(e) => setForm({ ...form, is_customizable: e.target.value === "true" })}
                    className="admin-input"
                  >
                    <option value="false">Non</option>
                    <option value="true">Oui — choix, remplacements et articles en plus</option>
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

              {/* Texte du client sur le box, comme pour les produits */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allow_text}
                    onChange={(e) => setForm({ ...form, allow_text: e.target.checked })}
                    className="w-4 h-4 accent-[#D7A12B]"
                  />
                  <span className="text-sm text-[#0a0a0a]">Le client peut écrire un texte sur le box</span>
                </label>
                {form.allow_text && (
                  <div>
                    <label htmlFor="box-text-price" className="admin-label">
                      Supplément pour le texte (FCFA)
                    </label>
                    <input
                      id="box-text-price"
                      type="number"
                      min="0"
                      value={form.text_price}
                      onChange={(e) => setForm({ ...form, text_price: e.target.value })}
                      placeholder="0 = offert"
                      className="admin-input"
                    />
                  </div>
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

                {/* Composition : un article par carte */}
                {form.selectedItems.length > 0 && (
                  <div className="mb-3 space-y-2">
                    {form.is_customizable && (
                      <p className="text-[11px] text-neutral-500">
                        Ouvrez « Choix &amp; remplacement » sur un article pour définir ce que le client peut changer.
                      </p>
                    )}
                    {form.selectedItems.map(renderItem)}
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
                      const taken = isAddon(product.id);
                      return (
                        <button
                          type="button"
                          key={product.id}
                          onClick={() => toggleProduct(product.id)}
                          disabled={taken}
                          aria-pressed={selected}
                          className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg border text-left transition-colors disabled:opacity-40 ${
                            selected
                              ? "bg-[#D7A12B]/10 border-[#D7A12B]/40"
                              : "bg-neutral-50 border-black/[0.12] hover:border-black/[0.18]"
                          }`}
                        >
                          <span className={`w-5 h-5 rounded border flex items-center justify-center flex-shrink-0 ${
                            selected ? "bg-[#D7A12B] border-[#D7A12B]" : "border-black/[0.15] bg-white"
                          }`}>
                            {selected && <Check size={14} className="text-[#0a0a0a]" />}
                          </span>
                          {product.image ? (
                            <img src={product.image} alt="" className="w-9 h-9 rounded object-cover" />
                          ) : (
                            <span className="w-9 h-9 rounded admin-thumb flex items-center justify-center">
                              <Package size={14} className="text-neutral-400" />
                            </span>
                          )}
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm text-[#0a0a0a] truncate">{product.title}</span>
                            <span className="block text-xs text-neutral-500">
                              {fmtPrice(product.price)}{taken && " · en option"}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ---- Articles en option ---- */}
              {form.is_customizable && (
                <div className="border border-black/[0.08] rounded-xl p-4 bg-neutral-50/50 space-y-3">
                  <div>
                    <label className="admin-label mb-0">Articles que le client peut ajouter</label>
                    <p className="text-[11px] text-neutral-500 mt-1">
                      Non compris dans le box : leur prix s&apos;ajoute si le client les choisit.
                    </p>
                  </div>
                  {form.addons.map(renderItem)}
                  <ChoiceAdder
                    placeholder="Nom de l'article en option"
                    priceLabel="Prix"
                    onAdd={(c) =>
                      addAddon({ is_custom: true, custom_name: c.name, custom_image: c.image || "", addon_price: c.price })
                    }
                  />
                  {activeProducts.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const product = products.find((p) => String(p.id) === e.target.value);
                        if (product) addAddon({ product_id: product.id, addon_price: product.price });
                      }}
                      aria-label="Ajouter un produit du catalogue en option"
                      className="admin-input"
                    >
                      <option value="">Ou ajouter un produit du catalogue…</option>
                      {activeProducts
                        .filter((p) => !isSelected(p.id) && !isAddon(p.id))
                        .map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.title} — {fmtPrice(p.price)}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              )}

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
