"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarDays, Library, Search, User } from "lucide-react";

// Five items — the conventional max for a bottom nav. Stats lives in the
// profile menu (it's a one-off destination), and the FAB is the only "add"
// surface on mobile.
const ITEMS = [
  { href: "/", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/library", label: "Library", icon: Library, exact: false },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, exact: false },
  { href: "/search", label: "Search", icon: Search, exact: false },
  { href: "/profile", label: "Profile", icon: User, exact: false },
];

export default function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-base-surface border-t border-base-border flex items-stretch justify-around z-40">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative flex-1 flex flex-col items-center justify-center gap-1 text-xs transition-colors ${
              active ? "text-accent-bright" : "text-ink-faint hover:text-ink-soft"
            }`}
          >
            <Icon size={18} />
            <span>{label}</span>
            {active && (
              <span className="absolute top-1 w-1 h-1 rounded-full bg-accent" aria-hidden />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
