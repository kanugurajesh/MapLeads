"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { History, ListChecks, MapPinned, Menu, Search, Settings, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BuyMeCoffee } from "./BuyMeCoffee";
import { AUTHOR, AuthorLinks, GitHubIcon, PROJECT_URL } from "./Contact";

const LINKS = [
  { href: "/search", label: "New search", icon: Search },
  { href: "/searches", label: "History", icon: History },
  { href: "/lists", label: "Lead lists", icon: ListChecks },
  { href: "/settings", label: "Settings", icon: Settings },
];

function Logo({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link href="/" onClick={onNavigate} className="flex items-center gap-2 px-2 font-semibold text-slate-900">
      <span className="grid place-items-center size-8 rounded-lg bg-blue-600 text-white">
        <MapPinned size={18} />
      </span>
      MapLeads
    </Link>
  );
}

/** Links and footer shared by the desktop sidebar and the mobile drawer. */
function NavBody({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <>
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = href === "/search" ? path === "/search" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
              active ? "bg-blue-50 text-blue-700 font-medium" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icon size={16} />
            {label}
          </Link>
        );
      })}
      <div className="mt-auto space-y-2 px-1 pt-6">
        <BuyMeCoffee className="w-full justify-center h-9 px-3 text-sm" />
        <a
          href={PROJECT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 whitespace-nowrap rounded-md px-1.5 py-1 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          <GitHubIcon size={14} /> Star MapLeads on GitHub
        </a>
        <div className="flex items-center justify-between pl-1.5 text-xs text-slate-500">
          <span className="whitespace-nowrap">By {AUTHOR.name}</span>
          <AuthorLinks />
        </div>
        <p className="px-1 text-xs text-slate-400 leading-relaxed">
          Data from Google Maps via the Places API. Use it in line with Google&apos;s terms and local privacy rules.
        </p>
      </div>
    </>
  );
}

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Desktop: fixed sidebar */}
      <nav
        aria-label="Main"
        className="hidden lg:flex w-56 shrink-0 border-r border-slate-200 bg-white px-3 py-5 flex-col gap-1 sticky top-0 h-screen overflow-y-auto"
      >
        <div className="pb-5">
          <Logo />
        </div>
        <NavBody path={path} />
      </nav>

      {/* Mobile: top bar with a slide-out menu (z-index above Leaflet's panes) */}
      <header className="lg:hidden sticky top-0 z-[1100] flex h-14 items-center justify-between border-b border-slate-200 bg-white px-2">
        <Logo />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="grid size-10 place-items-center rounded-md text-slate-700 hover:bg-slate-100"
        >
          <Menu size={20} />
        </button>
      </header>
      <AnimatePresence>
        {open && (
          <div key="mobile-nav" className="lg:hidden fixed inset-0 z-[1200]" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.div
              className="absolute inset-0 bg-slate-900/40"
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            />
            <motion.nav
              id="mobile-nav"
              aria-label="Main"
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-1 overflow-y-auto bg-white px-3 py-4 shadow-xl"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%", transition: { duration: 0.2, ease: "easeIn" } }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
            >
              <div className="flex items-center justify-between pb-4">
                <Logo onNavigate={close} />
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close menu"
                  autoFocus
                  className="grid size-10 place-items-center rounded-md text-slate-700 hover:bg-slate-100"
                >
                  <X size={20} />
                </button>
              </div>
              <NavBody path={path} onNavigate={close} />
            </motion.nav>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
