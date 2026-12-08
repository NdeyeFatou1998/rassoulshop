/**
 * Page Admin Livraison — /admin/delivery
 *
 * Zones de livraison :
 *  - Dakar : le client choisit son quartier ; chaque zone a un tarif.
 *  - Hors Dakar : chaque ville a un prix unique, choisie directement.
 * Le prix est appliqué au checkout, à la facture et aux emails.
 */

import { useEffect, useState } from "react";
import { Truck, Check, AlertCircle, Plus, Trash2, MapPin } from "lucide-react";
import { updateDeliveryZones } from "../../services/adminApi";
import { fetchDeliveryZones } from "../../utils/delivery";

const SECTIONS = [
  {
    region: "dakar",
    title: "Dakar — par quartier",
    help: "Le client choisit « Dakar » puis son quartier. Tous les quartiers d'une zone ont le même tarif.",
    newName: "Nouvelle zone",
  },
  {
    region: "hors_dakar",
    title: "Hors Dakar — prix unique par ville",
    help: "Le client choisit directement sa ville. Regroupez les villes qui ont le même tarif.",
    newName: "Hors Dakar",
  },
];

const inputCls =
  "w-full px-3 py-2.5 bg-neutral-50 border border-black/[0.12] rounded-lg text-[#0a0a0a] text-sm focus:border-[#D7A12B] focus:outline-none disabled:opacity-50";
const labelCls = "block text-xs text-neutral-500 uppercase tracking-wider mb-1";

let tempId = 0;

function toForm(zones) {
  return zones.map((z) => ({
    key: z.id,
    id: z.id,
    region: z.region,
    name: z.name,
    price: String(z.price),
    places: z.places.join("\n"),
  }));
}

function splitPlaces(text) {
  return text
    .split(/\n|,/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default function AdminDelivery() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchDeliveryZones()
      .then((data) => setZones(toForm(data)))
      .catch((err) => setError(err.message || "Impossible de charger les zones"))
      .finally(() => setLoading(false));
  }, []);

  function updateZone(key, patch) {
    setSuccess("");
    setZones((prev) => prev.map((z) => (z.key === key ? { ...z, ...patch } : z)));
  }

  function addZone(region, name) {
    setSuccess("");
    tempId += 1;
    setZones((prev) => [
      ...prev,
      { key: `new-${tempId}`, id: null, region, name, price: "2000", places: "" },
    ]);
  }

  function removeZone(zone) {
    const count = splitPlaces(zone.places).length;
    if (count && !window.confirm(`Supprimer « ${zone.name} » et ses ${count} lieu(x) ?`)) return;
    setSuccess("");
    setZones((prev) => prev.filter((z) => z.key !== zone.key));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    const payload = [];
    for (const z of zones) {
      const price = parseInt(z.price, 10);
      const name = z.name.trim();
      if (!name) {
        setError("Chaque zone doit avoir un nom");
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        setError(`${name} : entrez un prix valide`);
        return;
      }
      const places = splitPlaces(z.places);
      if (!places.length) {
        setError(`${name} : ajoutez au moins un lieu`);
        return;
      }
      payload.push({ ...(z.id ? { id: z.id } : {}), region: z.region, name, price, places });
    }
    if (!payload.length) {
      setError("Ajoutez au moins une zone de livraison");
      return;
    }

    setSaving(true);
    try {
      const data = await updateDeliveryZones(payload);
      setZones(toForm(data.zones || []));
      setSuccess("Zones de livraison enregistrées — le site est à jour");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#0a0a0a] flex items-center gap-2">
          <Truck size={20} className="text-[#D7A12B]" />
          Livraison
        </h2>
        <p className="text-sm text-neutral-500 mt-1">
          Au moment de commander, le client choisit sa région puis, à Dakar, son quartier. Le prix de
          livraison correspondant est ajouté au total (checkout, facture, emails). Un lieu par ligne.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        {SECTIONS.map((section) => {
          const sectionZones = zones.filter((z) => z.region === section.region);
          return (
            <section key={section.region} className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0a0a0a]">{section.title}</h3>
                <p className="text-xs text-neutral-500 mt-0.5">{section.help}</p>
              </div>

              {sectionZones.map((zone) => {
                const count = splitPlaces(zone.places).length;
                return (
                  <div key={zone.key} className="admin-card border border-black/[0.08] rounded-xl p-5 space-y-3">
                    <div className="grid grid-cols-[1fr_120px_auto] sm:grid-cols-[1fr_160px_auto] gap-3 items-end">
                      <div>
                        <label className={labelCls} htmlFor={`zone-name-${zone.key}`}>Nom</label>
                        <input
                          id={`zone-name-${zone.key}`}
                          value={zone.name}
                          onChange={(e) => updateZone(zone.key, { name: e.target.value })}
                          disabled={loading}
                          required
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls} htmlFor={`zone-price-${zone.key}`}>Prix (FCFA)</label>
                        <input
                          id={`zone-price-${zone.key}`}
                          type="number"
                          min={0}
                          step={100}
                          value={zone.price}
                          onChange={(e) => updateZone(zone.key, { price: e.target.value })}
                          disabled={loading}
                          required
                          className={inputCls}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeZone(zone)}
                        className="h-[42px] px-3 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors flex items-center justify-center"
                        aria-label={`Supprimer ${zone.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor={`zone-places-${zone.key}`}>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={11} />
                          {section.region === "dakar" ? "Quartiers" : "Villes"} ({count})
                        </span>
                      </label>
                      <textarea
                        id={`zone-places-${zone.key}`}
                        value={zone.places}
                        onChange={(e) => updateZone(zone.key, { places: e.target.value })}
                        disabled={loading}
                        rows={Math.min(8, Math.max(3, count + 1))}
                        placeholder="Un lieu par ligne"
                        className={`${inputCls} resize-y`}
                      />
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => addZone(section.region, section.newName)}
                disabled={loading}
                className="w-full py-2.5 rounded-lg border border-dashed border-black/[0.2] text-sm text-neutral-600 hover:border-[#D7A12B] hover:text-[#0a0a0a] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Plus size={15} /> Ajouter une zone
              </button>
            </section>
          );
        })}

        {success && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center gap-2 text-emerald-600 text-sm">
            <Check size={16} />
            {success}
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center gap-2 text-red-500 text-sm">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving || loading}
          className="sticky bottom-4 w-full py-2.5 bg-[#D7A12B] text-[#0a0a0a] rounded-lg text-sm font-semibold hover:bg-[#E8B945] disabled:opacity-50 transition-colors shadow-lg"
        >
          {saving ? "Enregistrement..." : "Enregistrer les zones de livraison"}
        </button>
      </form>
    </div>
  );
}
