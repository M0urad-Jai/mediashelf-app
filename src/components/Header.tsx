// src/components/Header.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Search, Plus } from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES, slugToMediaType } from "@/lib/mediaConfig";
import { MediaType } from "@prisma/client";
import AddItemModal from "./AddItemModal";
import ProfileMenu from "./ProfileMenu";
import { useEscapeKey } from "@/lib/useEscapeKey";

function pageTitle(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname === "/calendar") return "Calendar";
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
  const [addOpen, setAddOpen] = useState(false);
  const [addType, setAddType] = useState<MediaType>(MEDIA_TYPES[0]);

  useEscapeKey(() => setAddOpen(false), addOpen);

  return (
    <header
      className="h-16 border-b border-base-border flex items-center justify-between px-6 shrink-0 bg-base/80 backdrop-blur sticky top-0 z-30"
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

        <button
          onClick={() => setAddOpen(true)}
          className="w-9 h-9 flex items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-bright transition-colors duration-200"
          aria-label="Add to library"
        >
          <Plus size={17} />
        </button>

        <div className="ml-1">
          <ProfileMenu
            align="end"
          />
        </div>
      </div>

      {addOpen && (
        <AddItemModal
          type={addType}
          onTypeChange={setAddType}
          onClose={() => setAddOpen(false)}
          onAdded={() => {
            setAddOpen(false);
            router.push(`/library/${MEDIA_CONFIG[addType].slug}`);
            router.refresh();
          }}
        />
      )}
    </header>
  );
}
