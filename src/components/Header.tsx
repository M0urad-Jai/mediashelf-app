// src/components/Header.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Search, Plus, Bell } from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES, slugToMediaType } from "@/lib/mediaConfig";
import { MediaType } from "@prisma/client";
import AddItemModal from "./AddItemModal";
import ProfileMenu from "./ProfileMenu";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { useScrollDirection } from "@/lib/useScrollDirection";

function pageTitle(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname === "/search") return "Search";
  if (pathname.startsWith("/collections")) return "Collections";
  if (pathname === "/statistics") return "Statistics";
  if (pathname.startsWith("/settings")) return "Settings";
  if (pathname === "/profile") return "Profile";
  if (pathname === "/library") return "All Media";
  const match = pathname.match(/^\/library\/([^/]+)/);
  if (match) {
    const type = slugToMediaType(match[1]);
    if (type) return MEDIA_CONFIG[type].label;
  }
  return "MediaShelf";
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [addType, setAddType] = useState<MediaType | null>(null);
  const [scrollContainer, setScrollContainer] = useState<HTMLElement | null>(null);
  const { isVisible } = useScrollDirection(scrollContainer);

  useEscapeKey(() => setQuickAddOpen(false), quickAddOpen);
  useEscapeKey(() => setNotifOpen(false), notifOpen);
  useEscapeKey(() => setAddType(null), addType !== null);

  // Find the scroll container
  useEffect(() => {
    const findScrollContainer = () => {
      // Try to find by data attribute first
      const container = document.querySelector('[data-scroll-container]');
      if (container) {
        setScrollContainer(container as HTMLElement);
        return;
      }

      // Fallback: find the main content container
      const main = document.querySelector('main');
      if (main) {
        let parent = main.parentElement;
        while (parent) {
          const style = getComputedStyle(parent);
          if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
            setScrollContainer(parent);
            return;
          }
          parent = parent.parentElement;
        }
      }

      // Last resort: use window
      setScrollContainer(null);
    };

    // Wait for DOM to be fully rendered
    const timeout = setTimeout(findScrollContainer, 100);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <header 
      className={`h-16 border-b border-base-border flex items-center justify-between px-6 shrink-0 bg-base/80 backdrop-blur sticky top-0 z-30 transition-all duration-300 ease-in-out ${
        isVisible 
          ? 'opacity-100 translate-y-0' 
          : 'opacity-0 -translate-y-full pointer-events-none'
      }`}
    >
      <h1 className="font-display text-lg font-semibold">{pageTitle(pathname)}</h1>

      <div className="flex items-center gap-2">
        <Link
          href="/search"
          className="w-9 h-9 flex items-center justify-center rounded-lg text-ink-soft hover:bg-base-raised hover:text-ink transition-colors duration-200"
          aria-label="Search"
        >
          <Search size={17} />
        </Link>

        <div className="relative">
          <button
            onClick={() => setQuickAddOpen((v) => !v)}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-bright transition-colors duration-200"
            aria-label="Quick add"
          >
            <Plus size={17} />
          </button>
          {quickAddOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setQuickAddOpen(false)} />
              <div className="absolute right-0 mt-2 w-44 surface-card rounded-lg shadow-card py-1.5 z-50">
                {MEDIA_TYPES.map((type) => (
                  <button
                    key={type}
                    onClick={() => {
                      setAddType(type);
                      setQuickAddOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-ink-soft hover:bg-base-raised hover:text-ink transition-colors duration-200"
                  >
                    Add {MEDIA_CONFIG[type].labelSingular.toLowerCase()}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-ink-soft hover:bg-base-raised hover:text-ink transition-colors duration-200"
            aria-label="Notifications"
          >
            <Bell size={17} />
          </button>
          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 mt-2 w-64 surface-card rounded-lg shadow-card p-4 z-50">
                <p className="text-sm text-ink-soft">No notifications yet.</p>
                <p className="text-xs text-ink-faint mt-1">
                  This is a placeholder — notifications aren&apos;t wired up to anything yet.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="ml-1">
          <ProfileMenu 
            menuPosition="dynamic" 
            align="end"
          />
        </div>
      </div>

      {addType && (
        <AddItemModal
          type={addType}
          onClose={() => setAddType(null)}
          onAdded={() => {
            setAddType(null);
            router.push(`/library/${MEDIA_CONFIG[addType].slug}`);
            router.refresh();
          }}
        />
      )}
    </header>
  );
}