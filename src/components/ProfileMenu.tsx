"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { User, Settings, LogOut, BarChart3 } from "lucide-react";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { useUserProfile } from "@/components/UserProfileProvider";

const MENU_WIDTH = 208; // w-52
const MENU_GAP = 8;

export default function ProfileMenu({
  align = "end",
  isOpen: controlledIsOpen,
  onToggle,
}: {
  align?: "start" | "end";
  isOpen?: boolean;
  onToggle?: () => void;
  /** @deprecated position is now computed from the button's actual location — kept so existing callers don't break. */
  menuPosition?: "left" | "right" | "top" | "bottom" | "dynamic";
}) {
  const { data: session } = useSession();
  const { profile } = useUserProfile();
  const [internalOpen, setInternalOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const initial = (session?.user?.name || session?.user?.email || "?").slice(0, 1).toUpperCase();
  const avatarUrl = profile?.avatarUrl ?? null;

  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalOpen;

  const handleToggle = () => {
    if (onToggle) onToggle();
    else setInternalOpen((v) => !v);
  };

  const handleClose = () => {
    if (onToggle) onToggle();
    else setInternalOpen(false);
  };

  useEscapeKey(handleClose, isOpen);

  // Click outside — checks both the button and the portaled menu, since
  // the menu no longer lives inside the same DOM subtree as the button.
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      handleClose();
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Compute a fixed-position anchor from the button's real screen position
  // every time the menu opens, so it renders correctly regardless of any
  // ancestor's overflow/clipping (this is also why it's portaled to <body>
  // instead of rendered inline — the sidebar clips overflow-x, which used
  // to cut this menu off when it opened near the left edge).
  useEffect(() => {
    if (!isOpen || !buttonRef.current) {
      setCoords(null);
      return;
    }

    function place() {
      const rect = buttonRef.current!.getBoundingClientRect();
      const menuHeight = menuRef.current?.offsetHeight ?? 180;

      let left = align === "end" ? rect.right - MENU_WIDTH : rect.left;
      left = Math.min(Math.max(left, MENU_GAP), window.innerWidth - MENU_WIDTH - MENU_GAP);

      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < menuHeight + MENU_GAP && rect.top > menuHeight + MENU_GAP;
      const top = openUpward ? rect.top - menuHeight - MENU_GAP : rect.bottom + MENU_GAP;

      setCoords({ top, left });
    }

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [isOpen, align]);

  return (
    <>
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="w-9 h-9 rounded-full bg-accent-gradient flex items-center justify-center text-xs font-semibold text-white overflow-hidden shrink-0"
        aria-label="Account menu"
        aria-expanded={isOpen}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
        ) : (
          initial
        )}
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            style={{ position: "fixed", top: coords?.top ?? -9999, left: coords?.left ?? -9999, width: MENU_WIDTH }}
            className="surface-card rounded-lg shadow-card py-1.5 z-50"
          >
            <div className="px-3 py-2 border-b border-base-border mb-1">
              <div className="text-sm font-medium truncate">{session?.user?.name || "Your account"}</div>
              <div className="text-xs text-ink-faint truncate">{session?.user?.email}</div>
            </div>
            <MenuLink href="/profile" icon={User} label="Profile" onClick={handleClose} />
            <MenuLink href="/settings" icon={Settings} label="Settings" onClick={handleClose} />
            <MenuLink href="/statistics" icon={BarChart3} label="Statistics" onClick={handleClose} />
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-sm text-ink-faint hover:text-danger hover:bg-danger/10 transition-colors duration-200"
            >
              <LogOut size={15} />
              Sign out
            </button>
          </div>,
          document.body
        )}
    </>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  onClick,
}: {
  href: string;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2.5 px-3 py-2 text-sm text-ink-soft hover:text-ink hover:bg-base-raised transition-colors duration-200"
    >
      <Icon size={15} />
      {label}
    </Link>
  );
}
