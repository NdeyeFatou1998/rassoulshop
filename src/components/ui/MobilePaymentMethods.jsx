import OrangeMoneyLogo from "./OrangeMoneyLogo";
import WaveLogo from "./WaveLogo";

export default function MobilePaymentMethods() {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="flex items-center gap-2">
        <OrangeMoneyLogo className="h-7 w-auto" alt="" />
        <WaveLogo className="h-7 w-auto" alt="" />
      </div>
      <span className="text-[9.5px] md:text-[10px] uppercase tracking-[0.1em] text-neutral-500 leading-tight">
        Orange Money · Wave
      </span>
    </div>
  );
}
