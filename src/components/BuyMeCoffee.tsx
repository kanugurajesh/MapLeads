import { Coffee } from "lucide-react";

export const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/rajeshkanugu";

export function BuyMeCoffee({ className = "", label = "Buy me a coffee" }: { className?: string; label?: string }) {
  return (
    <a
      href={BUY_ME_A_COFFEE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-md bg-[#FFDD00] font-medium text-slate-900 hover:bg-[#f5d400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${className}`}
    >
      <Coffee size={16} aria-hidden />
      {label}
    </a>
  );
}
