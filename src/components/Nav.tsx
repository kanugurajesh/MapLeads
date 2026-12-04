"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, ListChecks, MapPinned, Search, Settings } from "lucide-react";

const LINKS = [
  { href: "/", label: "New search", icon: Search },
  { href: "/searches", label: "History", icon: History },
  { href: "/lists", label: "Lead lists", icon: ListChecks },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="w-56 shrink-0 border-r border-slate-200 bg-white px-3 py-5 flex flex-col gap-1 sticky top-0 h-screen">
      <Link href="/" className="flex items-center gap-2 px-2 pb-5 font-semibold text-slate-900">
        <span className="grid place-items-center size-8 rounded-lg bg-blue-600 text-white">
          <MapPinned size={18} />
        </span>
        MapLeads
      </Link>
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
              active ? "bg-blue-50 text-blue-700 font-medium" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icon size={16} />
            {label}
          </Link>
        );
      })}
      <p className="mt-auto px-2 text-xs text-slate-400 leading-relaxed">
        Data from Google Maps via the Places API. Use it in line with Google&apos;s terms and local privacy rules.
      </p>
    </nav>
  );
}
