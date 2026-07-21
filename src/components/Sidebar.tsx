"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  LayoutDashboard,
  CalendarDays,
  Library,
  Search,
  FolderHeart,
  BarChart3,
  BookOpen,
  Film,
  Disc3,
  Tv,
  Sparkles,
  BookMarked,
  Gamepad2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import ProfileMenu from "./ProfileMenu";

const MEDIA_ICONS = { BOOK: BookOpen, MOVIE: Film, ALBUM: Disc3, SHOW: Tv, ANIME: Sparkles, MANGA: BookMarked, GAME: Gamepad2 };

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("mediashelf-sidebar-collapsed");
    if (stored === "true") setCollapsed(true);
  }, []);

  function toggle() {
    setCollapsed((v) => {
      localStorage.setItem("mediashelf-sidebar-collapsed", String(!v));
      return !v;
    });
  }

  const handleProfileToggle = () => {
    setIsProfileOpen(!isProfileOpen);
  };

  return (
    <aside
      className={`hidden md:flex shrink-0 flex-col border-r border-base-border bg-base-surface/60 transition-all duration-300 h-full overflow-x-hidden ${
        collapsed ? "w-[68px] px-2" : "w-60 px-3"
      }`}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {/* Logo and Toggle Button Container */}
      <div className={`relative flex items-center mb-2 py-2 ${collapsed ? "justify-center" : "justify-between"}`}>
        {/* Left side - App Icon */}
        <div className="relative w-8 h-8 rounded-lg shrink-0">
          <Link 
            href="/" 
            className={`absolute inset-0 w-full h-full rounded-lg bg-accent-gradient transition-all duration-300 ${
              collapsed && isHovering ? 'opacity-0 scale-75 pointer-events-none' : 'opacity-100 scale-100'
            }`}
          />
          
          <button
            onClick={toggle}
            className={`absolute inset-0 w-full h-full rounded-lg border border-base-border bg-base-surface shadow-md flex items-center justify-center transition-all duration-300 hover:bg-base-raised hover:shadow-lg hover:scale-105 active:scale-95 ${
              collapsed 
                ? isHovering 
                  ? 'opacity-100 scale-100 pointer-events-auto' 
                  : 'opacity-0 scale-75 pointer-events-none'
                : 'opacity-0 scale-75 pointer-events-none'
            }`}
          >
            <PanelLeftOpen size={18} className="text-ink-soft" />
          </button>
        </div>
        
        {!collapsed && (
          <Link href="/" className="flex-1 ml-3">
            <span className="font-display font-semibold text-lg transition-opacity duration-200">
              Shelved
            </span>
          </Link>
        )}

        {!collapsed && (
          <button
            onClick={toggle}
            className="w-8 h-8 rounded-lg border border-base-border bg-base-surface/80 shadow-sm flex items-center justify-center transition-all duration-300 hover:bg-base-raised hover:shadow-md hover:scale-105 active:scale-95"
          >
            <PanelLeftClose size={18} className="text-ink-soft" />
          </button>
        )}
      </div>

      <nav className="flex-1 flex flex-col gap-1 overflow-y-auto overflow-x-hidden">
        <NavItem href="/" active={pathname === "/"} icon={LayoutDashboard} label="Dashboard" collapsed={collapsed} />
        <NavItem href="/calendar" active={pathname === "/calendar"} icon={CalendarDays} label="Calendar" collapsed={collapsed} />
        {!collapsed && (
          <div className="font-mono text-[10px] tracking-widest text-ink-faint mt-3 mb-1 px-3">LIBRARY</div>
        )}
        {collapsed && <Divider />}
        <NavItem href="/library" active={pathname === "/library"} icon={Library} label="All Media" collapsed={collapsed} />
        {MEDIA_TYPES.map((type) => {
          const cfg = MEDIA_CONFIG[type];
          const href = `/library/${cfg.slug}`;
          return (
            <NavItem
              key={type}
              href={href}
              active={pathname.startsWith(href)}
              icon={MEDIA_ICONS[type]}
              label={cfg.label}
              collapsed={collapsed}
            />
          );
        })}
        {!collapsed && (
          <div className="font-mono text-[10px] tracking-widest text-ink-faint mt-3 mb-1 px-3">MORE</div>
        )}
        {collapsed && <Divider />}
        <NavItem href="/search" active={pathname === "/search"} icon={Search} label="Search" collapsed={collapsed} />
        <NavItem href="/collections" active={pathname.startsWith("/collections")} icon={FolderHeart} label="Collections" collapsed={collapsed} />
        <NavItem href="/statistics" active={pathname === "/statistics"} icon={BarChart3} label="Statistics" collapsed={collapsed} />
      </nav>

      <div className="flex-shrink-0 flex flex-col gap-2 py-2">
        <div className={`flex items-center gap-3 px-1 py-2 rounded-lg hover:bg-base-raised transition-colors duration-200 ${
          collapsed ? "justify-center" : ""
        }`}>
          {collapsed ? (
            <ProfileMenu 
              align="end"
              isOpen={isProfileOpen}
              onToggle={handleProfileToggle}
              menuPosition="dynamic"
            />
          ) : (
            <>
              <ProfileMenu 
                align="start"
                isOpen={isProfileOpen}
                onToggle={handleProfileToggle}
                menuPosition="dynamic"
              />
              <div 
                className="flex-1 min-w-0 cursor-pointer"
                onClick={handleProfileToggle}
              >
                <div className="text-sm truncate">{session?.user?.name || session?.user?.email}</div>
                <div className="text-[11px] text-ink-faint">Click for profile &amp; settings</div>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

function Divider() {
  return <div className="h-px bg-base-border my-2 mx-1" />;
}

function Tooltip({ label }: { label: string }) {
  return (
    <span className="pointer-events-none absolute left-full ml-2 whitespace-nowrap rounded-md bg-base-raised border border-base-border px-2.5 py-1.5 text-xs text-ink opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50 shadow-card">
      {label}
    </span>
  );
}

function NavItem({
  href,
  active,
  icon: Icon,
  label,
  collapsed,
}: {
  href: string;
  active: boolean;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  collapsed: boolean;
}) {
  return (
    <Link
      href={href}
      className={`nav-item group relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors duration-200 ${
        collapsed ? "justify-center px-0" : ""
      } ${
        active ? "bg-accent-soft text-accent-bright font-medium" : "text-ink-soft hover:bg-base-raised hover:text-ink"
      }`}
    >
      {active && !collapsed && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full bg-accent" />
      )}
      {active && collapsed && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-full bg-accent" />
      )}
      <Icon size={16} />
      {!collapsed && label}
      {collapsed && <Tooltip label={label} />}
    </Link>
  );
}