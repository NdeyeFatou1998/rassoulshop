import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import OrangeMoneyLogo from "./OrangeMoneyLogo";

function formatRemaining(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Paiement Orange Money : liens vers l'application sur téléphone, QR code sinon. */
export default function OrangeQrPayment({ order, qr }) {
  const [remaining, setRemaining] = useState(() => qr.deadline - Date.now());
  const [onPhone] = useState(() => window.matchMedia("(pointer: coarse)").matches);

  /* Simple affichage : c'est le serveur qui décide que le code a expiré */
  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(qr.deadline - Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [qr.deadline]);

  const links = [
    { url: qr.links?.maxit, label: "Payer avec Max It" },
    { url: qr.links?.om, label: "Payer avec Orange Money" },
    { url: qr.links?.other, label: "Ouvrir l'application" },
  ].filter((link) => link.url);
  const showLinks = onPhone && links.length > 0;

  return (
    <div className="space-y-5">
      <OrangeMoneyLogo className="h-10 w-auto mx-auto" />
      <div>
        <h1 className="font-serif text-2xl text-[#0a0a0a]">Payer {Number(order.total).toLocaleString("fr-FR")} FCFA</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Commande <span className="font-mono font-semibold text-[#D7A12B]">{order.reference}</span>
        </p>
      </div>

      {showLinks && (
        <div className="space-y-3">
          {links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-full bg-[#FF7900] text-black text-sm font-bold"
            >
              <Smartphone size={16} />
              {link.label}
            </a>
          ))}
          <p className="text-xs text-neutral-500">Validez dans l'application, puis revenez sur cette page.</p>
        </div>
      )}

      <div className="rounded-2xl border border-black/[0.08] bg-white p-5">
        <img
          src={`data:image/png;base64,${qr.qrCode}`}
          alt="QR code de paiement Orange Money"
          className="w-56 h-56 mx-auto object-contain"
        />
        <p className="text-sm text-neutral-600 mt-4">
          {showLinks
            ? "Ou scannez ce code depuis un autre téléphone."
            : "Scannez ce code avec l'application Max It ou Orange Money."}
        </p>
      </div>

      <p className="text-sm text-neutral-600" role="status">
        En attente de votre paiement. Le code expire dans{" "}
        <span className="font-semibold tabular-nums">{formatRemaining(remaining)}</span>.
      </p>
    </div>
  );
}
