/**
 * Page Admin Envoi d'argent — /admin/transfers (administrateurs seulement)
 *
 * Envoie de l'argent du compte marchand vers un numéro :
 *  - Wave : API Payout
 *  - Orange Money : API Cash In
 * Saisie → récapitulatif + code d'envoi → historique.
 *
 * Props facultatives :
 *   embedded — masque le titre (page affichée en sous-onglet)
 *   prefill  — { provider, phone, amount, name, reason, orderId } : orderId = remboursement
 */

import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { AlertCircle, Check, RefreshCw, Send } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  checkTransfer,
  createTransfer,
  fetchTransfers,
  fetchWaveBalance,
  resolveTransfer,
} from "../../services/adminApi";

const PROVIDERS = { wave: "Wave", orange_money: "Orange Money" };

const STATUS = {
  processing: { label: "En cours", style: "bg-amber-50 text-amber-700" },
  succeeded: { label: "Réussi", style: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Échoué", style: "bg-red-50 text-red-600" },
  unknown: { label: "À vérifier", style: "bg-orange-100 text-orange-800" },
  reversed: { label: "Annulé", style: "bg-neutral-100 text-neutral-600" },
};

const EMPTY = { provider: "wave", phone: "", amount: "", name: "", reason: "", orderId: null };

function toForm(prefill) {
  if (!prefill) return EMPTY;
  const form = { ...EMPTY };
  for (const key of Object.keys(EMPTY)) {
    if (prefill[key] != null) form[key] = prefill[key];
  }
  if (!PROVIDERS[form.provider]) form.provider = EMPTY.provider;
  return form;
}

const fcfa = (n) => `${Number(n || 0).toLocaleString("fr-FR")} F`;
const inputClass =
  "w-full border border-black/[0.12] rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#D7A12B]";

export default function AdminTransfers({ embedded = false, prefill }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [balance, setBalance] = useState(null);
  const [form, setForm] = useState(() => toForm(prefill));
  const [confirm, setConfirm] = useState(null); // { ...form, requestId }
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await fetchTransfers();
      setData(next);
      if (next.providers.wave.ready) {
        fetchWaveBalance().then(setBalance).catch(() => setBalance(null));
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (prefill) setForm(toForm(prefill));
  }, [prefill]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const ready = data?.codeConfigured && data?.providers[form.provider]?.ready;

  function handleReview(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setCode("");
    /* Le même identifiant est réutilisé si on reclique : jamais deux envois */
    setConfirm({ ...form, requestId: crypto.randomUUID() });
  }

  async function handleSend(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { transfer } = await createTransfer({ ...confirm, amount: Number(confirm.amount), code });
      setConfirm(null);
      if (transfer.status === "failed") {
        setError(`Envoi refusé : ${transfer.error || "raison inconnue"}`);
      } else if (transfer.status === "unknown") {
        setError("Résultat incertain : ne renvoyez pas. Utilisez « Vérifier » dans l'historique.");
      } else {
        setForm({ ...EMPTY, provider: confirm.provider });
        setNotice(
          transfer.status === "succeeded"
            ? `${fcfa(transfer.amount)} envoyés au ${transfer.phone}`
            : "Envoi en cours — utilisez « Vérifier » pour suivre son statut"
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      load();
    }
  }

  async function handleCheck(id) {
    setError("");
    setNotice("");
    try {
      const result = await checkTransfer(id);
      setNotice(result.message || `Envoi n°${id} : ${STATUS[result.transfer.status]?.label}`);
    } catch (err) {
      setError(err.message);
    } finally {
      load();
    }
  }

  async function handleResolve(id, status) {
    const entered = window.prompt(
      `Clôturer l'envoi n°${id} comme « ${STATUS[status].label} » ?\nVérifiez d'abord votre relevé, puis tapez le code d'envoi.`
    );
    if (!entered) return;
    setError("");
    try {
      await resolveTransfer(id, status, entered);
      setNotice(`Envoi n°${id} clôturé`);
    } catch (err) {
      setError(err.message);
    } finally {
      load();
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      {!embedded && (
        <div>
          <h1 className="font-serif text-2xl md:text-3xl text-[#0a0a0a] mb-1">Envoi d'argent</h1>
          <p className="text-sm text-neutral-500">
            Depuis votre compte marchand Wave ou Orange Money vers un autre numéro
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="flex gap-2 rounded-lg bg-red-50 text-red-600 text-sm p-3">
          <AlertCircle size={18} className="shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="flex gap-2 rounded-lg bg-emerald-50 text-emerald-700 text-sm p-3">
          <Check size={18} className="shrink-0" /> {notice}
        </div>
      )}

      {data && (
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            ["Solde Wave", balance ? fcfa(balance.amount) : "—"],
            ["Envoyé aujourd'hui", `${fcfa(data.sentToday)} / ${fcfa(data.dailyLimit)}`],
            ["Maximum par envoi", fcfa(data.maxAmount)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-black/[0.08] p-4">
              <p className="text-xs uppercase tracking-wider text-neutral-400">{label}</p>
              <p className="text-lg font-semibold text-[#0a0a0a] mt-1">{value}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleReview} className="rounded-xl border border-black/[0.08] p-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(PROVIDERS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={form.provider === key}
              onClick={() => set({ provider: key })}
              className={`rounded-lg border py-3 text-sm font-semibold transition-colors ${
                form.provider === key
                  ? "border-[#D7A12B] bg-[#D7A12B]/12 text-[#8B6914]"
                  : "border-black/[0.12] text-neutral-500"
              }`}
            >
              {label}
              {key === "orange_money" && data?.providers.orange_money.environment === "sandbox" && " (test)"}
            </button>
          ))}
        </div>

        {form.orderId && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 text-amber-800 text-sm p-3">
            <span>Remboursement d'une commande : si le total est rendu, elle passera en « remboursée ».</span>
            <button type="button" onClick={() => set({ orderId: null })} className="font-semibold underline shrink-0">
              Retirer
            </button>
          </div>
        )}

        {data && !data.codeConfigured && (
          <p className="text-sm text-amber-700">
            Envois désactivés : la variable TRANSFER_CODE n'est pas définie sur le serveur.
          </p>
        )}
        {data && !data.providers[form.provider].ready && (
          <p className="text-sm text-amber-700">{PROVIDERS[form.provider]} n'est pas encore configuré sur le serveur.</p>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm text-neutral-600">
            Numéro du bénéficiaire
            <input required type="tel" inputMode="tel" placeholder="77 123 45 67" value={form.phone}
              onChange={(e) => set({ phone: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-neutral-600">
            Montant (F CFA)
            <input required type="number" min="1" step="1" max={data?.maxAmount} value={form.amount}
              onChange={(e) => set({ amount: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-neutral-600">
            Nom (facultatif)
            <input maxLength={100} value={form.name}
              onChange={(e) => set({ name: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-neutral-600">
            Motif (facultatif)
            <input maxLength={40} value={form.reason}
              onChange={(e) => set({ reason: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
        </div>

        <button type="submit" disabled={!ready}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D7A12B] text-[#0a0a0a] font-semibold text-sm rounded-lg hover:bg-[#E8B945] disabled:opacity-40">
          <Send size={16} /> Continuer
        </button>
      </form>

      <section>
        <h2 className="text-sm font-semibold text-[#0a0a0a] mb-3">Historique</h2>
        {!data ? (
          <p className="text-sm text-neutral-500">Chargement...</p>
        ) : data.transfers.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucun envoi pour le moment</p>
        ) : (
          <ul className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.08]">
            {data.transfers.map((t) => (
              <li key={t.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-[#0a0a0a]">
                    {fcfa(t.amount)} → {t.phone} {t.name && <span className="text-neutral-500">({t.name})</span>}
                  </p>
                  <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${STATUS[t.status]?.style}`}>
                    {STATUS[t.status]?.label || t.status}
                  </span>
                </div>
                <p className="text-xs text-neutral-400">
                  n°{t.id} · {PROVIDERS[t.provider]} · {new Date(t.createdAt).toLocaleString("fr-FR")} · {t.adminEmail}
                  {t.fee != null && ` · frais ${fcfa(t.fee)}`}
                </p>
                {t.orderId && (
                  <p className="text-xs text-[#8B6914]">Remboursement de la commande {t.orderReference || `n°${t.orderId}`}</p>
                )}
                {t.error && <p className="text-xs text-neutral-500">{t.error}</p>}
                {["processing", "unknown"].includes(t.status) && (
                  <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
                    <button onClick={() => handleCheck(t.id)} className="inline-flex items-center gap-1 text-[#8B6914]">
                      <RefreshCw size={12} /> Vérifier
                    </button>
                    <button onClick={() => handleResolve(t.id, "succeeded")} className="text-emerald-700">
                      Marquer réussi
                    </button>
                    <button onClick={() => handleResolve(t.id, "failed")} className="text-red-600">
                      Marquer échoué
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirm && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSend} role="dialog" aria-modal="true" aria-label="Confirmer l'envoi"
            className="bg-white rounded-xl p-6 w-full max-w-sm space-y-4">
            <h2 className="font-serif text-xl text-[#0a0a0a]">Confirmer l'envoi</h2>
            <div className="text-center py-2">
              <p className="text-3xl font-semibold text-[#0a0a0a]">{fcfa(confirm.amount)}</p>
              <p className="text-lg text-[#0a0a0a] mt-1">{confirm.phone}</p>
              <p className="text-sm text-neutral-500">
                {PROVIDERS[confirm.provider]} {confirm.name && `· ${confirm.name}`}
              </p>
            </div>
            <label className="block text-sm text-neutral-600">
              Code d'envoi
              <input required autoFocus type="password" autoComplete="off" value={code}
                onChange={(e) => setCode(e.target.value)} className={`${inputClass} mt-1`} />
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-3">
              <button type="button" disabled={busy} onClick={() => setConfirm(null)}
                className="flex-1 py-2.5 rounded-lg border border-black/[0.12] text-sm disabled:opacity-40">
                Annuler
              </button>
              <button type="submit" disabled={busy}
                className="flex-1 py-2.5 rounded-lg bg-[#D7A12B] font-semibold text-sm disabled:opacity-40">
                {busy ? "Envoi..." : "Envoyer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
