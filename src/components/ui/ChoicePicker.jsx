/**
 * Choix d'un modèle, d'une couleur, d'une taille…
 * Peu d'options : des pastilles. Beaucoup d'options avec photos : une rangée à faire
 * glisser, et « Voir tout » ouvre une grille (panneau en bas de l'écran sur téléphone).
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Package, Search, X } from "lucide-react";
import { thumbnail } from "../../utils/thumbnail";

const CHIPS_MAX = 4;
const STRIP_MAX = 6;
const SEARCH_FROM = 9;

const fmt = (n) => (Number(n) || 0).toLocaleString("fr-FR");

const normalize = (text) =>
  String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Chip({ option, selected, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg border bg-white text-xs text-left transition-all ${
        option.image ? "p-1 pr-3" : "px-3 py-2"
      } ${
        selected
          ? "border-[#D7A12B] ring-1 ring-[#D7A12B]/40 text-[#8B6914] font-semibold"
          : "border-black/[0.10] text-[#0a0a0a] hover:border-[#D7A12B]/40"
      }`}
    >
      {option.image && <img src={thumbnail(option.image, 160)} alt="" className="w-12 h-12 rounded-md object-cover" />}
      <span>
        {option.label}
        {option.price > 0 && <span className="block text-[10px] text-[#8B6914]">+{fmt(option.price)} FCFA</span>}
      </span>
      {selected && <Check size={11} className="text-[#D7A12B] flex-shrink-0" />}
    </button>
  );
}

/** Vignette carrée, utilisée dans la rangée et dans la grille */
function Card({ option, selected, zeroLabel, onClick, className = "" }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`relative flex flex-col text-left rounded-lg border bg-white p-1 transition-all ${
        selected ? "border-[#D7A12B] ring-1 ring-[#D7A12B]/50" : "border-black/[0.10] hover:border-[#D7A12B]/40"
      } ${className}`}
    >
      <span className="block w-full aspect-square rounded-md overflow-hidden bg-neutral-100">
        {option.image ? (
          <img src={thumbnail(option.image, 400)} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <span className="w-full h-full flex items-center justify-center">
            <Package size={18} className="text-neutral-300" />
          </span>
        )}
      </span>
      {selected && (
        <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#D7A12B] flex items-center justify-center">
          <Check size={11} className="text-[#0a0a0a]" />
        </span>
      )}
      <span className="block px-0.5 pt-1 text-[11px] leading-tight text-[#0a0a0a] line-clamp-2">{option.label}</span>
      {(option.price > 0 || zeroLabel) && (
        <span className="block px-0.5 pb-0.5 text-[10px] text-[#8B6914] font-semibold">
          {option.price > 0 ? `+${fmt(option.price)} FCFA` : zeroLabel}
        </span>
      )}
    </button>
  );
}

function Sheet({ title, options, selectedKey, zeroLabel, onSelect, onClose }) {
  const [query, setQuery] = useState("");
  const closeRef = useRef(null);
  const found = options.filter((o) => normalize(o.label).includes(normalize(query)));

  /* La page derrière ne défile pas ; Échap ferme ; le focus revient au bouton d'origine */
  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/55 sm:p-4"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[85dvh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl"
      >
        <div className="flex-shrink-0 px-4 pt-3 pb-2 border-b border-black/[0.06] space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#0a0a0a]">{title}</p>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="w-10 h-10 -mr-2 flex items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
            >
              <X size={18} />
            </button>
          </div>
          {options.length >= SEARCH_FROM && (
            <label className="relative block">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher…"
                aria-label="Rechercher"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-black/[0.10] text-base sm:text-sm text-[#0a0a0a] focus:border-[#D7A12B] focus:outline-none"
              />
            </label>
          )}
        </div>
        <div className="overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {found.map((option) => (
              <Card
                key={option.key}
                option={option}
                selected={selectedKey === option.key}
                zeroLabel={zeroLabel}
                onClick={() => {
                  onSelect(option.key);
                  onClose();
                }}
              />
            ))}
          </div>
          {found.length === 0 && <p className="text-sm text-neutral-400 text-center py-8">Aucun résultat.</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * options : [{ key, label, image, price }] ; zeroLabel : mention des options sans supplément
 */
export default function ChoicePicker({ label, sheetTitle, options, selectedKey, zeroLabel, onSelect }) {
  const [open, setOpen] = useState(false);
  const stripRef = useRef(null);
  const compact = options.length > CHIPS_MAX && options.some((o) => o.image);

  /* La rangée reste courte : les premières options, plus celle prise dans la grille */
  const [pinned, setPinned] = useState(null);
  const beyond = options.slice(STRIP_MAX);
  const extra = beyond.find((o) => o.key === pinned) || beyond.find((o) => o.key === selectedKey);
  const first = options.slice(0, STRIP_MAX);
  const strip = extra ? [first[0], extra, ...first.slice(1, STRIP_MAX - 1)] : first;
  const hidden = options.length - strip.length;

  /* Après un choix dans la grille, amène sa vignette sous les yeux sans déplacer la page */
  function selectFromSheet(key) {
    setPinned(key);
    onSelect(key);
    requestAnimationFrame(() => {
      const row = stripRef.current;
      const card = row?.querySelector('[aria-pressed="true"]');
      if (card) row.scrollLeft = card.offsetLeft - row.firstElementChild.offsetLeft;
    });
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <p className="text-[11px] text-neutral-500 min-w-0">{label}</p>
        {compact && hidden > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex-shrink-0 py-1 text-xs font-semibold text-[#8B6914] underline underline-offset-2"
          >
            Voir tout ({options.length})
          </button>
        )}
      </div>

      {!compact ? (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Chip
              key={option.key}
              option={option}
              selected={selectedKey === option.key}
              onClick={() => onSelect(option.key)}
            />
          ))}
        </div>
      ) : (
        <div ref={stripRef} className="flex gap-2 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {strip.map((option) => (
            <Card
              key={option.key}
              option={option}
              selected={selectedKey === option.key}
              zeroLabel={zeroLabel}
              onClick={() => onSelect(option.key)}
              className="w-[104px] flex-shrink-0 snap-start"
            />
          ))}
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="w-[104px] flex-shrink-0 snap-start rounded-lg border border-dashed border-[#D7A12B]/60 text-xs font-semibold text-[#8B6914]"
            >
              + {hidden} autres
            </button>
          )}
        </div>
      )}

      {open && (
        <Sheet
          title={sheetTitle}
          options={options}
          selectedKey={selectedKey}
          zeroLabel={zeroLabel}
          onSelect={selectFromSheet}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
