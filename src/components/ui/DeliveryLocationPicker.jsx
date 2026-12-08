/**
 * Choix du lieu de livraison au checkout.
 * 1. Région : Dakar, ou une ville hors Dakar (prix unique affiché).
 * 2. Si Dakar : quartier, regroupé par zone avec son tarif.
 */

import { useMemo, useState } from "react";
import { ChevronDown, MapPin, Truck } from "lucide-react";
import { findDeliveryLocation, formatFcfa, getDakarZones, getOutsideDakarPlaces } from "../../utils/delivery";

const selectCls =
  "w-full appearance-none pl-4 pr-10 py-3 premium-input rounded-xl text-sm text-[#0a0a0a] focus:border-[#D7A12B]/60 focus:outline-none transition-colors";
const labelCls =
  "block text-[10px] uppercase tracking-[0.18em] text-neutral-600 font-semibold mb-1.5";

function SelectBox({ id, value, onChange, children }) {
  return (
    <div className="relative">
      <select id={id} value={value} onChange={onChange} required className={selectCls}>
        {children}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
      />
    </div>
  );
}

export default function DeliveryLocationPicker({ zones, value, onChange }) {
  const dakarZones = useMemo(() => getDakarZones(zones), [zones]);
  const outsidePlaces = useMemo(() => getOutsideDakarPlaces(zones), [zones]);
  const selected = findDeliveryLocation(zones, value);

  /* « Dakar » choisi mais quartier pas encore sélectionné */
  const [dakarPending, setDakarPending] = useState(false);
  const isDakar = dakarPending || selected?.region === "dakar";

  const regionValue = isDakar
    ? "dakar"
    : selected
      ? `out:${outsidePlaces.findIndex((p) => p.zoneId === selected.zoneId && p.place === selected.place)}`
      : "";

  function handleRegion(e) {
    const next = e.target.value;
    if (next === "dakar") {
      setDakarPending(true);
      onChange(null);
      return;
    }
    setDakarPending(false);
    const place = outsidePlaces[Number(next.slice(4))];
    onChange(place ? { zoneId: place.zoneId, place: place.place } : null);
  }

  function handleDakarPlace(e) {
    const [zoneIndex, placeIndex] = e.target.value.split(":").map(Number);
    const zone = dakarZones[zoneIndex];
    const place = zone?.places[placeIndex];
    onChange(zone && place ? { zoneId: zone.id, place } : null);
  }

  const dakarValue =
    selected?.region === "dakar"
      ? (() => {
          const zi = dakarZones.findIndex((z) => z.id === selected.zoneId);
          return zi >= 0 ? `${zi}:${dakarZones[zi].places.indexOf(selected.place)}` : "";
        })()
      : "";

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="delivery-region" className={labelCls}>
          <span className="inline-flex items-center gap-1.5"><MapPin size={10} />Où habitez-vous ? *</span>
        </label>
        <SelectBox id="delivery-region" value={regionValue} onChange={handleRegion}>
          <option value="" disabled>Choisissez votre région</option>
          {dakarZones.length > 0 && <option value="dakar">Dakar (tarif selon le quartier)</option>}
          {outsidePlaces.length > 0 && (
            <optgroup label="Hors Dakar">
              {outsidePlaces.map((p, i) => (
                <option key={`${p.zoneId}-${p.place}`} value={`out:${i}`}>
                  {p.place} — {formatFcfa(p.price)}
                </option>
              ))}
            </optgroup>
          )}
        </SelectBox>
      </div>

      {isDakar && (
        <div>
          <label htmlFor="delivery-dakar-place" className={labelCls}>
            <span className="inline-flex items-center gap-1.5"><MapPin size={10} />Votre quartier à Dakar *</span>
          </label>
          <SelectBox id="delivery-dakar-place" value={dakarValue} onChange={handleDakarPlace}>
            <option value="" disabled>Choisissez votre quartier</option>
            {dakarZones.map((zone, zi) => (
              <optgroup key={zone.id} label={`${zone.name} — ${formatFcfa(zone.price)}`}>
                {zone.places.map((place, pi) => (
                  <option key={place} value={`${zi}:${pi}`}>
                    {place} — {formatFcfa(zone.price)}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectBox>
          <p className="text-[11px] text-neutral-400 mt-1.5">
            Votre quartier n&apos;est pas dans la liste ? Choisissez le plus proche et précisez-le dans l&apos;adresse.
          </p>
        </div>
      )}

      {selected && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#D7A12B]/10 border border-[#D7A12B]/30 text-sm">
          <Truck size={16} className="text-[#D7A12B] shrink-0" />
          <span className="text-[#0a0a0a]">
            Livraison à <strong>{selected.place}</strong>
            {selected.region === "dakar" ? ` (${selected.zoneName})` : ""} :{" "}
            <strong>{formatFcfa(selected.price)}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
