"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <aside className="w-60 shrink-0 border-r border-base-border bg-base-surface/60 px-4 py-6 flex flex-col gap-8">
      <Link href="/" className="block">
        <div className="font-display font-semibold text-xl leading-none bg-accent-gradient bg-clip-text text-transparent">
          MediaShelf
        </div>
        <div className="font-mono text-[10px] tracking-widest text-ink-faint mt-1.5">
          YOUR LIBRARY
        </div>
      </Link>

      <nav className="flex flex-col gap-1">
        <SidebarLink href="/" active={pathname === "/"} label="Overview" />
        <div className="font-mono text-[10px] tracking-widest text-ink-faint mt-3 mb-1 px-3">
          LIBRARY
        </div>
        {MEDIA_TYPES.map((type) => {
          const cfg = MEDIA_CONFIG[type];
          const href = `/library/${cfg.slug}`;
          return (
            <SidebarLink
              key={type}
              href={href}
              active={pathname.startsWith(href)}
              label={cfg.label}
            />
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        <Link
          href="/account"
          className={`px-3 py-2 rounded-lg text-sm transition-colors ${
            pathname === "/account"
              ? "bg-accent-soft text-accent-bright"
              : "text-ink-soft hover:bg-base-raised"
          }`}
        >
          <div className="truncate">{session?.user?.name || session?.user?.email}</div>
          <div className="text-[11px] text-ink-faint">Account &amp; security</div>
        </Link>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="text-left px-3 py-2 text-sm text-ink-faint hover:text-danger rounded-lg hover:bg-danger-soft transition-colors"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}

function SidebarLink({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={`px-3 py-2 rounded-lg text-sm transition-colors ${
        active
          ? "bg-accent-soft text-accent-bright font-medium"
          : "text-ink-soft hover:bg-base-raised hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
}
