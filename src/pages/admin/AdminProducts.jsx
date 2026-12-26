/**
 * Page Admin Produits — /admin/products
 *
 * Layout 2 colonnes :
 * ┌────────────────┬────────────────────────────────────────────────┐
 * │ Recherche      │ Champs inline du produit sélectionné           │
 * │ + Nouveau      │ (titre, desc, image, prix, stock, promo…)      │
 * │ Liste produits │ ─────────────────────────────────────────────  │
 * │                │ Section Variantes :                            │
 * │                │   Couleur: [Rouge✕] [Vert✕] [+ Ajouter]       │
 * │                │   Taille:  [S✕] [M✕] [+ Ajouter]              │
 * └────────────────┴────────────────────────────────────────────────┘
 */

import { useState, useEffect, useCallback } from "react";
import {
  Plus, Trash2, Search, X, Tag, Save,
  ChevronRight, Image as ImageIcon, Check, Pencil, Flag
} from "lucide-react";
import { getStockAlert, DEFAULT_LOW_STOCK_THRESHOLD } from "../../utils/stockAlert";
import { fetchShopSettings } from "../../services/adminApi";
import { BOITES_VIP_SLUG } from "../../constants/categories";
import { isColorType } from "../../utils/variants";

export default function AdminProducts() {
  const token = localStorage.getItem("rassoul_admin_token");

  /* ---- Données ---- */
  const [products, setProducts]     = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState("");

  /* ---- Produit sélectionné / nouveau ---- */
  const [selected, setSelected]   = useState(null); /* product objet ou "new" */
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState("");
  const [saved, setSaved]         = useState(false);   /* feedback succès */
  const [successMsg, setSuccessMsg] = useState("");    /* toast succès */

  /* ---- Formulaire produit ---- */
  const emptyForm = {
    title:"", description:"", price:"", promoPrice:"", promoActive:false,
    promoEndsAt:"", category_id:"", category:"", stock:"0", badge:"", rating:"0", image:"", active:true,
    is_vip: false,
    personalizable: false,
    personalizationPrice: "",
  };
  const [form, setForm] = useState(emptyForm);

  /* ---- Variantes ---- */
  const [variantTypes, setVariantTypes]   = useState([]); /* types globaux */
  const [byType, setByType]               = useState([]); /* options du produit groupées */
  const [selTypeId, setSelTypeId]         = useState("");  /* dropdown type sélectionné */
  const [newOptName, setNewOptName]       = useState("");
  const [newOptImage, setNewOptImage]     = useState("");
  const [uploadingImg, setUploadingImg]   = useState(false);
  const [editingOpt, setEditingOpt]       = useState(null);  /* {id, name} option en cours d'édition */
  const [editOptName, setEditOptName]     = useState("");
  /* Variantes en attente (création produit, avant premier enregistrement) */
  const [pendingVariants, setPendingVariants] = useState([]);
  const [lowStockThreshold, setLowStockThreshold] = useState(DEFAULT_LOW_STOCK_THRESHOLD);

  const stockAlert = (stock) => getStockAlert(stock, lowStockThreshold);

  /* ---- Chargements ---- */
  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/products?limit=500&admin=true", { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setProducts(data.products || []);
    } finally { setLoading(false); }
  }, [token]);

  async function loadCategories() {
    const res = await fetch("/api/categories");
    const data = await res.json();
    setCategories(data.categoriesFull || []);
  }

  async function loadVariantTypes() {
    const res = await fetch("/api/variant-types", { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setVariantTypes(data.variant_types || []);
  }

  async function loadByType(productId) {
    const res = await fetch(`/api/products/${productId}/variant-options`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setByType(data.by_type || []);
  }

  useEffect(() => {
    loadProducts();
    loadCategories();
    loadVariantTypes();
    fetchShopSettings()
      .then((data) => {
        if (data.lowStockThreshold != null) {
          setLowStockThreshold(Number(data.lowStockThreshold));
        }
      })
      .catch(() => {});
  }, []);

  /* ---- Sélectionner un produit : re-fetch complet depuis l'API puis charger form ---- */
  async function selectProduct(p) {
    setSelected(p);
    setError("");
    setSelTypeId("");
    setNewOptName("");
    setNewOptImage("");
    /* Re-fetch pour avoir TOUS les champs (promo, active, etc.) */
    try {
      const res = await fetch(`/api/products/${p.id}?admin=true`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const full = data.product || p;
      setSelected(full);
      setForm({
        title: full.title || "",
        description: full.description || "",
        price: String(full.price || ""),
        promoPrice: full.promo_price ? String(full.promo_price) : "",
        promoActive: !!full.promo_active,
        promoEndsAt: full.promo_ends_at ? full.promo_ends_at.slice(0, 16) : "",
        category_id: full.category_id ? String(full.category_id) : "",
        category: full.category || full.category_slug || "",
        stock: String(full.stock ?? 0),
        badge: full.badge || "",
        rating: String(full.rating || 0),
        image: full.image || "",
        active: full.active !== false,
        is_vip: !!full.is_vip,
        personalizable: !!full.is_personalizable,
        personalizationPrice:
          full.personalization_price != null ? String(full.personalization_price) : "",
      });
      loadByType(full.id);
    } catch {
      /* fallback sur les données de la liste */
      setForm({
        title: p.title || "",
        description: p.description || "",
        price: String(p.price || ""),
        promoPrice: p.promo_price ? String(p.promo_price) : "",
        promoActive: !!p.promo_active,
        promoEndsAt: p.promo_ends_at ? p.promo_ends_at.slice(0, 16) : "",
        category_id: p.category_id ? String(p.category_id) : "",
        category: p.category || p.category_slug || "",
        stock: String(p.stock ?? 0),
        badge: p.badge || "",
        rating: String(p.rating || 0),
        image: p.image || "",
        active: p.active !== false,
        is_vip: !!p.is_vip,
        personalizable: !!p.is_personalizable,
        personalizationPrice:
          p.personalization_price != null ? String(p.personalization_price) : "",
      });
      loadByType(p.id);
    }
  }

  function selectNew() {
    setSelected("new");
    setForm(emptyForm);
    setError("");
    setByType([]);
    setPendingVariants([]);
    setSelTypeId("");
    setNewOptName("");
    setNewOptImage("");
    setEditingOpt(null);
  }

  function pendingToByType(pending) {
    const map = new Map();
    for (const p of pending) {
      if (!map.has(p.variant_type_id)) {
        map.set(p.variant_type_id, {
          type_id: p.variant_type_id,
          type_name: p.type_name,
          options: [],
        });
      }
      map.get(p.variant_type_id).options.push({
        id: p.tempId,
        name: p.name,
        image: p.image,
        price_modifier: p.price_modifier ?? 0,
        _pending: true,
      });
    }
    return Array.from(map.values());
  }

  async function flushPendingVariants(productId) {
    for (const p of pendingVariants) {
      await fetch(`/api/products/${productId}/variant-options`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          variant_type_id: p.variant_type_id,
          name: p.name,
          image: p.image || null,
          price_modifier: p.price_modifier ?? 0,
        }),
      });
    }
    setPendingVariants([]);
  }

  /* ---- Boîtes VIP : type global « Couleur », créé au premier besoin ---- */
  async function ensureColorType() {
    const existing = variantTypes.find((t) => isColorType(t.name));
    if (existing) return existing;
    const res = await fetch("/api/variant-types", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: "Couleur" }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Impossible de créer le type « Couleur »");
    setVariantTypes((prev) => [...prev, data.variant_type]);
    return data.variant_type;
  }

  async function createOption(productId, typeId, name, image) {
    const res = await fetch(`/api/products/${productId}/variant-options`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ variant_type_id: typeId, name, image: image || null, price_modifier: 0 })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message || "Erreur lors de l'ajout");
  }

  /* ---- Sauvegarder produit ---- */
  async function handleSave(e) {
    e.preventDefault();
    setError(""); setSaving(true);
    try {
      const basePrice = parseInt(form.price, 10) || 0;
      let personalizationPrice = null;
      if (form.personalizable) {
        if (form.personalizationPrice === "" || form.personalizationPrice == null) {
          setError("Indiquez le prix avec personnalisation.");
          return;
        }
        personalizationPrice = parseInt(form.personalizationPrice, 10);
        if (!Number.isFinite(personalizationPrice) || personalizationPrice < 0) {
          setError("Prix avec personnalisation invalide.");
          return;
        }
        if (personalizationPrice < basePrice) {
          setError(
            `Le prix avec personnalisation (${personalizationPrice.toLocaleString("fr-FR")} FCFA) ne peut pas être inférieur au prix normal (${basePrice.toLocaleString("fr-FR")} FCFA).`
          );
          return;
        }
      }

      const payload = {
        title: form.title, description: form.description || null,
        price: basePrice,
        promo_price: form.promoPrice ? parseInt(form.promoPrice) : null,
        promo_active: form.promoActive, promo_ends_at: form.promoEndsAt || null,
        category_id: form.category_id ? parseInt(form.category_id) : null,
        category: form.category,
        active: form.active !== undefined ? form.active : true,
        stock: parseInt(form.stock) || 0,
        badge: form.badge || null, rating: parseFloat(form.rating) || 0,
        image: form.image || null,
        is_vip: form.category === BOITES_VIP_SLUG,
        is_personalizable: form.personalizable,
        personalization_price: personalizationPrice,
      };
      const isNew = selected === "new";
      const url = isNew ? "/api/products" : `/api/products/${selected.id}`;
      const res = await fetch(url, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) { setError(data.message || "Erreur"); return; }

      if (isNew && data.product?.id && pendingVariants.length > 0) {
        await flushPendingVariants(data.product.id);
      }

      /* Couleur saisie mais pas encore ajoutée : ne pas la perdre */
      if (isVipForm && newOptName.trim() && data.product?.id) {
        const type = await ensureColorType();
        await createOption(data.product.id, type.id, newOptName.trim(), newOptImage);
        setNewOptName("");
        setNewOptImage("");
        if (!isNew) loadByType(data.product.id);
      }

      await loadProducts();
      /* Feedback succès */
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      if (isNew) {
        /* Sur mobile : retour à la liste après création */
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
          setSuccessMsg(`"${data.product?.title || 'Produit'}" créé avec succès !`);
          setTimeout(() => setSuccessMsg(""), 3000);
          setSelected(null);
        } else if (data.product) {
          selectProduct(data.product);
        }
      }
    } catch (err) { setError(err.message);
    } finally { setSaving(false); }
  }

  /* ---- Supprimer produit ---- */
  async function handleDelete(p) {
    if (!confirm(`Supprimer "${p.title}" ?`)) return;
    await fetch(`/api/products/${p.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setSelected(null);
    loadProducts();
  }

  /* ---- Upload image produit ---- */
  async function uploadProductImage(file) {
    setUploadingImg(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Upload Cloudinary échoué");
      }
      setForm((f) => ({ ...f, image: data.imageUrl }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImg(false);
    }
  }

  /* ---- Catégorie dropdown ---- */
  function handleCatSelect(e) {
    const id = e.target.value;
    const cat = categories.find(c => String(c.id) === id);
    setForm(f => ({ ...f, category_id: id, category: cat ? cat.slug : "" }));
  }

  /* ---- Ajouter option variante ---- */
  async function handleAddOption() {
    const name = newOptName.trim();
    if (!name || !selected || (!isVipForm && !selTypeId)) return;
    setError("");

    try {
      const type = isVipForm
        ? await ensureColorType()
        : variantTypes.find((t) => String(t.id) === selTypeId);
      const typeId = type?.id ?? parseInt(selTypeId, 10);

      if (selected === "new") {
        setPendingVariants((prev) => [
          ...prev,
          {
            tempId: `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            variant_type_id: typeId,
            type_name: type?.name || "",
            name,
            image: newOptImage || null,
            price_modifier: 0,
          },
        ]);
      } else {
        await createOption(selected.id, typeId, name, newOptImage);
        loadByType(selected.id);
      }
      setNewOptName("");
      setNewOptImage("");
    } catch (err) {
      setError(err.message);
    }
  }

  /* ---- Supprimer option variante ---- */
  async function handleDeleteOption(oid, isPending = false) {
    if (isPending || String(oid).startsWith("pending-")) {
      setPendingVariants((prev) => prev.filter((p) => p.tempId !== oid));
      return;
    }
    await fetch(`/api/products/variant-options/${oid}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (selected && selected !== "new") loadByType(selected.id);
  }

  /* ---- Modifier le nom d'une option variante ---- */
  async function handleSaveOpt(oid, isPending = false) {
    if (!editOptName.trim()) return;

    if (isPending || String(oid).startsWith("pending-")) {
      setPendingVariants((prev) =>
        prev.map((p) => (p.tempId === oid ? { ...p, name: editOptName.trim() } : p))
      );
      setEditingOpt(null);
      return;
    }

    await fetch(`/api/products/variant-options/${oid}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: editOptName.trim() })
    });
    setEditingOpt(null);
    if (selected && selected !== "new") loadByType(selected.id);
  }

  /* ---- Upload image option ---- */
  async function uploadOptImage(file) {
    setUploadingImg(true);
    const fd = new FormData(); fd.append("image", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
      const data = await res.json();
      setNewOptImage(data.imageUrl || "");
    } finally { setUploadingImg(false); }
  }

  const variantsByType = selected === "new" ? pendingToByType(pendingVariants) : byType;
  /* Boîte VIP : la section Variantes devient « Couleurs disponibles » */
  const isVipForm = form.category === BOITES_VIP_SLUG;

  const filtered = products.filter(p =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    (p.category || "").toLowerCase().includes(search.toLowerCase())
  );
  const fmtP = n => (n || 0).toLocaleString("fr-FR") + " FCFA";
  const catName = slug => categories.find(c => c.slug === slug)?.name || slug;

  /* ================================================================
     JSX — Layout 2 colonnes
     ================================================================ */
  /* Sur mobile : liste visible si rien sélectionné, formulaire visible si sélectionné */
  const showList = !selected;
  const showForm = !!selected;

  return (
    <div className="md:flex md:gap-5 md:h-[calc(100vh-8rem)] md:min-h-0">

      {/* ---- COLONNE GAUCHE : liste produits (cachée sur mobile quand formulaire ouvert) ---- */}
      <div className={`${
        showList ? 'flex' : 'hidden md:flex'
      } flex-col w-full md:w-72 md:flex-shrink-0 admin-card rounded-xl border border-black/[0.08] overflow-hidden min-h-[60vh] md:min-h-0 md:h-auto`}>
        {/* Toast succès création (mobile) */}
        {successMsg && (
          <div className="mx-3 mt-3 px-3 py-2 bg-emerald-500/15 border border-emerald-500/30 rounded-lg text-emerald-400 text-xs">
            ✓ {successMsg}
          </div>
        )}
        <div className="p-3 space-y-2">
          <button
            onClick={selectNew}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${selected === "new" ? "bg-[#D7A12B] text-[#0a0a0a]" : "bg-[#D7A12B]/10 text-[#D7A12B] hover:bg-[#D7A12B]/20"}`}
          >
            <Plus size={15} /> Nouveau produit
          </button>
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-full pl-9 pr-3 py-2 bg-neutral-50 border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] placeholder-[#555] focus:border-[#D7A12B] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto admin-list">
          {loading ? Array.from({length:6}).map((_,i) => <div key={i} className="h-14 mx-2 my-1 admin-card rounded-lg animate-pulse" />) :
          filtered.map(p => {
            const alert = stockAlert(p.stock);
            return (
            <div
              key={p.id}
              className={`flex items-center gap-2 px-2.5 py-2 mx-1 rounded-lg transition-colors ${
                selected !== "new" && selected?.id === p.id ? "bg-[#D7A12B]/10" : "hover:bg-neutral-50"
              } ${alert ? "border-l-2 border-l-red-500 bg-red-500/[0.04]" : ""}`}
            >
              {/* Image + indicateur stock */}
              <div className="relative flex-shrink-0">
                {p.image
                  ? <img src={p.image} alt="" className="w-8 h-8 rounded-md object-cover" />
                  : <div className="w-8 h-8 rounded-md admin-thumb flex items-center justify-center"><Tag size={11} className="text-neutral-400" /></div>
                }
                {alert && (
                  <span
                    className="absolute -top-1 -right-1 flex items-center justify-center w-4 h-4 bg-red-600 rounded-full border border-white shadow-sm"
                    title={alert.label}
                  >
                    <Flag size={9} className="text-white fill-white" />
                  </span>
                )}
              </div>

              {/* Infos — clic pour modifier */}
              <button
                type="button"
                onClick={() => selectProduct(p)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-1 min-w-0">
                  <p className="text-xs font-medium text-[#0a0a0a] truncate leading-tight">{p.title}</p>
                  {alert && (
                    <span
                      className="flex-shrink-0 flex items-center gap-0.5 px-1 py-0.5 rounded bg-red-500/20 text-red-400 text-[8px] font-bold uppercase tracking-wide"
                      title={alert.label}
                    >
                      <Flag size={8} className="fill-red-400" />
                      {alert.level === "out" ? "Rupture" : "Faible"}
                    </span>
                  )}
                </div>
                <p className={`text-[10px] leading-tight mt-0.5 ${
                  alert ? "text-red-400 font-medium" : "text-neutral-400"
                }`}>
                  {fmtP(p.price)} · Stock : {Number(p.stock) || 0}
                </p>
              </button>

              {/* Boutons action */}
              <div className="flex items-center gap-0.5 flex-shrink-0">
                <button
                  type="button"
                  title="Modifier"
                  onClick={() => selectProduct(p)}
                  className="p-1.5 rounded-md text-neutral-400 hover:text-[#D7A12B] hover:bg-[#D7A12B]/10 transition-colors"
                >
                  <Pencil size={12} />
                </button>
                <button
                  type="button"
                  title="Supprimer"
                  onClick={() => handleDelete(p)}
                  className="p-1.5 rounded-md text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          );
          })}
        </div>
      </div>

      {/* ---- COLONNE DROITE : formulaire (cachée sur mobile si rien sélectionné) ---- */}
      <div className={`${
        showForm ? 'block' : 'hidden md:block'
      } flex-1 min-w-0 overflow-y-auto`}>
        {!selected ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400">
            <Tag size={36} className="mb-3 text-neutral-500" />
            <p className="text-sm">Sélectionnez un produit ou créez-en un nouveau</p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5 pb-10 pt-1">
            {/* Bouton retour mobile */}
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="md:hidden flex items-center gap-1.5 text-xs text-neutral-500 hover:text-[#0a0a0a] mb-3 transition-colors"
            >
              ← Retour à la liste
            </button>

            {/* Header */}
            <div className="flex items-center gap-2 justify-between sticky top-0 bg-white py-2 z-10 min-w-0 -mx-1 px-1">
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-[#0a0a0a] truncate">
                  {selected === "new" ? "Nouveau produit" : selected.title}
                </h2>
                {selected !== "new" && stockAlert(selected.stock ?? form.stock) && (
                  <p className="flex items-center gap-1 text-[10px] text-red-400 font-semibold mt-0.5">
                    <Flag size={10} className="fill-red-400" />
                    {stockAlert(selected.stock ?? form.stock).label}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {selected !== "new" && (
                  <button type="button" onClick={() => handleDelete(selected)}
                    className="p-2 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                    <Trash2 size={14} />
                  </button>
                )}
                <button type="submit" disabled={saving}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                    saved ? 'bg-emerald-500 text-white' : 'bg-[#D7A12B] text-[#0a0a0a] hover:bg-[#E8B945]'
                  }`}>
                  <Save size={13} />
                  <span className="hidden sm:inline">{saving ? "Enregistrement…" : saved ? "✓ Sauvegardé" : "Enregistrer"}</span>
                  <span className="sm:hidden">{saving ? "…" : saved ? "✓" : "OK"}</span>
                </button>
              </div>
            </div>

            {error && <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>}

            {/* ---- Titre + Active ---- */}
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Titre *</label>
                <input value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))} required
                  className="w-full px-3 py-2.5 admin-card border border-black/[0.08] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none" />
              </div>
              <div className="flex-shrink-0 pt-5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.active} onChange={e=>setForm(f=>({...f,active:e.target.checked}))} className="w-4 h-4 accent-[#D7A12B]" />
                  <span className="text-xs text-neutral-500 uppercase tracking-wider">Visible</span>
                </label>
              </div>
            </div>

            {/* ---- Description ---- */}
            <div>
              <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Description</label>
              <textarea value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} rows={3}
                className="w-full px-3 py-2.5 admin-card border border-black/[0.08] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none resize-none" />
            </div>

            {/* ---- Image ---- */}
            <div>
              <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Image</label>
              <div className="flex items-center gap-3">
                {form.image
                  ? <img src={form.image} alt="" className="w-16 h-16 rounded-lg object-cover border border-black/[0.12]" />
                  : <div className="w-16 h-16 rounded-lg admin-card border border-black/[0.08] flex items-center justify-center"><ImageIcon size={18} className="text-neutral-400" /></div>
                }
                <div className="flex-1">
                  <input type="file" accept="image/*"
                    onChange={e => e.target.files[0] && uploadProductImage(e.target.files[0])}
                    className="w-full text-sm text-neutral-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#D7A12B] file:text-[#0a0a0a] hover:file:bg-[#E8B945] file:cursor-pointer" />
                  {form.image && <button type="button" onClick={()=>setForm(f=>({...f,image:""}))} className="mt-1 text-xs text-red-400">Supprimer</button>}
                </div>
              </div>
            </div>

            {/* ---- Prix / Stock / Note ---- */}
            <div className="grid grid-cols-3 gap-3">
              {[["Prix (FCFA) *","number","price","0"],["Stock","number","stock","0"],["Note","number","rating","0"]].map(([lbl,type,key,min]) => (
                <div key={key}>
                  <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">{lbl}</label>
                  <input type={type} value={form[key]} min={min} max={key==="rating"?"5":undefined} step={key==="rating"?"0.1":undefined}
                    onChange={e => setForm(f=>({...f,[key]:e.target.value}))}
                    required={key==="price"}
                    className="w-full px-3 py-2.5 admin-card border border-black/[0.08] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none" />
                </div>
              ))}
            </div>

            {/* ---- Catégorie + Badge ---- */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Catégorie</label>
                <select value={form.category_id} onChange={handleCatSelect}
                  className="w-full px-3 py-2.5 admin-card border border-black/[0.08] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none">
                  <option value="">— Choisir —</option>
                  {categories
                    .filter((c) => c.active || c.is_system)
                    .map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </select>
                {form.category === BOITES_VIP_SLUG && (
                  <p className="mt-2 text-xs text-neutral-500 leading-relaxed">
                    Réservé aux emballages VIP des coffrets cadeau — invisible dans la boutique publique.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Badge</label>
                <input value={form.badge} onChange={e=>setForm(f=>({...f,badge:e.target.value}))} placeholder="Nouveau, Best-seller…"
                  className="w-full px-3 py-2.5 admin-card border border-black/[0.08] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none" />
              </div>
            </div>

            {/* ---- Promo ---- */}
            <div className="border border-black/[0.08] rounded-xl p-4 space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.promoActive} onChange={e=>setForm(f=>({...f,promoActive:e.target.checked}))} className="w-4 h-4 accent-[#D7A12B]" />
                <span className="text-sm text-[#0a0a0a]">Activer la promotion</span>
              </label>
              {form.promoActive && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Prix promo (FCFA)</label>
                    <input type="number" value={form.promoPrice} min="0" onChange={e=>setForm(f=>({...f,promoPrice:e.target.value}))}
                      className="w-full px-3 py-2.5 bg-neutral-50 border border-black/[0.12] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-500 uppercase tracking-wider mb-1">Fin de la promo</label>
                    <input type="datetime-local" value={form.promoEndsAt} onChange={e=>setForm(f=>({...f,promoEndsAt:e.target.value}))}
                      className="w-full px-3 py-2.5 bg-neutral-50 border border-black/[0.12] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none" />
                  </div>
                </div>
              )}
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.personalizable}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      personalizable: e.target.checked,
                      personalizationPrice: e.target.checked ? f.personalizationPrice : "",
                    }))
                  }
                  className="w-4 h-4 accent-[#D7A12B]"
                />
                <span className="text-sm text-[#0a0a0a]">Produit personnalisable</span>
              </label>
              {form.personalizable && (
                <div className="space-y-2 pt-1">
                  <label className="block text-xs text-neutral-500 uppercase tracking-wider">
                    Prix avec personnalisation (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={form.price || 0}
                    value={form.personalizationPrice}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, personalizationPrice: e.target.value }))
                    }
                    placeholder={form.price || "0"}
                    className="w-full px-3 py-2.5 bg-neutral-50 border border-black/[0.12] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none"
                    required
                  />
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    Doit être supérieur ou égal au prix normal
                    {form.price
                      ? ` (${Number(form.price).toLocaleString("fr-FR")} FCFA)`
                      : ""}
                    . Affiché au client s&apos;il choisit la personnalisation.
                  </p>
                </div>
              )}
            </div>

            {/* ================================================================
                SECTION VARIANTES — création (en attente) ou modification (API)
                ================================================================ */}
            <div className="border border-black/[0.08] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#0a0a0a] uppercase tracking-wider">
                    {isVipForm ? "Couleurs disponibles" : "Variantes"}
                  </h3>
                  {selected === "new" && pendingVariants.length > 0 && (
                    <span className="text-[10px] text-[#D7A12B]/80">
                      {pendingVariants.length} {isVipForm ? "couleur" : "option"}{pendingVariants.length > 1 ? "s" : ""} — enregistrées avec le produit
                    </span>
                  )}
                </div>

                {isVipForm && (
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    Ajoutez chaque couleur de cette boîte : le client choisira parmi elles à la commande.
                    La photo (facultative) montre la boîte dans cette couleur.
                  </p>
                )}

                {!isVipForm && variantTypes.length === 0 ? (
                  <p className="text-xs text-neutral-400 italic">
                    Aucun type défini — créez-en dans l'onglet <span className="text-[#D7A12B]">Variantes</span>.
                  </p>
                ) : (
                  <>
                    {/* Formulaire compact : dropdown type + nom + prix + bouton */}
                    <div className="flex gap-2 flex-wrap items-center">
                      {!isVipForm && (
                        <select value={selTypeId} onChange={e=>setSelTypeId(e.target.value)}
                          className="px-3 py-2 bg-neutral-50 border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] focus:border-[#D7A12B] focus:outline-none">
                          <option value="">— Type —</option>
                          {variantTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      )}
                      <input value={newOptName} onChange={e=>setNewOptName(e.target.value)}
                        onKeyDown={e=>{ if (e.key==="Enter") { e.preventDefault(); handleAddOption(); } }}
                        placeholder={isVipForm ? "Couleur (Or, Noir, Blanc…)" : "Nom (Rouge, XL…)"}
                        className="flex-1 min-w-[120px] px-3 py-2 bg-neutral-50 border border-black/[0.12] rounded-lg text-xs text-[#0a0a0a] placeholder-[#555] focus:border-[#D7A12B] focus:outline-none" />
                      {/* Photo option */}
                      <label className="w-9 h-9 rounded-lg bg-neutral-50 border border-black/[0.12] flex items-center justify-center cursor-pointer overflow-hidden hover:border-[#D7A12B] transition-colors flex-shrink-0" title="Photo (optionnel)">
                        {uploadingImg ? <div className="w-3.5 h-3.5 border border-[#D7A12B] border-t-transparent rounded-full animate-spin" />
                          : newOptImage ? <img src={newOptImage} alt="" className="w-full h-full object-cover" />
                          : <ImageIcon size={13} className="text-neutral-400" />}
                        <input type="file" accept="image/*" className="hidden" onChange={e=>e.target.files[0]&&uploadOptImage(e.target.files[0])} />
                      </label>
                      <button type="button" onClick={handleAddOption} disabled={!newOptName.trim()||(!isVipForm && !selTypeId)}
                        className="flex items-center gap-1 px-3 py-2 bg-[#D7A12B] text-[#0a0a0a] rounded-lg text-xs font-semibold disabled:opacity-40 hover:bg-[#E8B945] transition-colors flex-shrink-0">
                        <Plus size={12} /> Ajouter
                      </button>
                    </div>

                    {/* Liste compacte des options groupées par type */}
                    {variantsByType.filter(bt => bt.options.length > 0).length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {variantsByType.filter(bt => bt.options.length > 0).map(bt => (
                          <div key={bt.type_id} className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] text-[#D7A12B] uppercase tracking-wider font-semibold w-20 flex-shrink-0">{bt.type_name}</span>
                            <div className="flex flex-wrap gap-1.5">
                              {bt.options.map(opt => {
                                const isPending = !!opt._pending;
                                return editingOpt?.id === opt.id ? (
                                  /* ---- Mode édition inline ---- */
                                  <span key={opt.id} className="flex items-center gap-1 bg-neutral-50 border border-[#D7A12B]/40 rounded-md overflow-hidden">
                                    {opt.image && <img src={opt.image} alt="" className="w-6 h-6 object-cover flex-shrink-0" />}
                                    <input
                                      value={editOptName}
                                      onChange={e => setEditOptName(e.target.value)}
                                      onKeyDown={e => { if (e.key==="Enter") handleSaveOpt(opt.id, isPending); if (e.key==="Escape") setEditingOpt(null); }}
                                      autoFocus
                                      className="w-24 px-2 py-1 bg-transparent text-xs text-[#0a0a0a] outline-none" />
                                    <button type="button" onClick={()=>handleSaveOpt(opt.id, isPending)}
                                      className="px-1.5 text-[#D7A12B] hover:text-white"><Check size={11} /></button>
                                    <button type="button" onClick={()=>setEditingOpt(null)}
                                      className="pr-1.5 text-neutral-400 hover:text-white"><X size={10} /></button>
                                  </span>
                                ) : (
                                  /* ---- Mode affichage ---- */
                                  <span key={opt.id} className={`flex items-center gap-1 bg-neutral-50 border rounded-md px-2 py-0.5 text-xs text-[#0a0a0a] group ${isPending ? "border-[#D7A12B]/30" : "border-black/[0.08]"}`}>
                                    {opt.image && <img src={opt.image} alt="" className="w-4 h-4 rounded object-cover" />}
                                    {opt.name}
                                    <button type="button"
                                      onClick={()=>{ setEditingOpt(opt); setEditOptName(opt.name); }}
                                      className="text-neutral-400 hover:text-[#D7A12B] md:opacity-0 md:group-hover:opacity-100 transition-all">
                                      <Pencil size={9} />
                                    </button>
                                    <button type="button" onClick={()=>handleDeleteOption(opt.id, isPending)}
                                      className="text-neutral-400 hover:text-red-400 md:opacity-0 md:group-hover:opacity-100 transition-all">
                                      <X size={10} />
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
          </form>
        )}
      </div>
    </div>
  );
}
