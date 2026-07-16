"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { User, Settings, LogOut } from "lucide-react";

export default function ProfileMenu({ 
  align = "end",
  isOpen: controlledIsOpen,
  onToggle,
  menuPosition = "bottom"
}: { 
  align?: "start" | "end";
  isOpen?: boolean;
  onToggle?: () => void;
  menuPosition?: "left" | "right" | "top" | "bottom" | "dynamic";
}) {
  const { data: session } = useSession();
  const [internalOpen, setInternalOpen] = useState(false);
  const [dynamicPosition, setDynamicPosition] = useState<"top" | "bottom" | "left" | "right">("bottom");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const initial = (session?.user?.name || session?.user?.email || "?").slice(0, 1).toUpperCase();

  // Use controlled or internal state
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalOpen;
  
  const handleToggle = () => {
    if (onToggle) {
      onToggle();
    } else {
      setInternalOpen(!internalOpen);
    }
  };

  const handleClose = () => {
    if (onToggle) {
      onToggle();
    } else {
      setInternalOpen(false);
    }
  };

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current && 
        !wrapperRef.current.contains(event.target as Node)
      ) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Calculate dynamic position when menu opens
  useEffect(() => {
    if (isOpen && menuPosition === "dynamic" && buttonRef.current && menuRef.current) {
      const buttonRect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 208; // w-52 = 13rem = 208px
      const menuHeight = 250; // Approximate height of the menu
      
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      
      // Check space on each side
      const spaceRight = viewportWidth - buttonRect.right;
      const spaceLeft = buttonRect.left;
      const spaceBottom = viewportHeight - buttonRect.bottom;
      const spaceTop = buttonRect.top;
      
      // Determine horizontal position
      let horizontal: "left" | "right" = "left";
      if (align === "end") {
        // If align is end, check if there's enough space on the right
        if (spaceRight >= menuWidth) {
          horizontal = "right";
        } else if (spaceLeft >= menuWidth) {
          horizontal = "left";
        } else {
          // If neither side has enough space, use the side with more space
          horizontal = spaceRight >= spaceLeft ? "right" : "left";
        }
      } else {
        // If align is start, check if there's enough space on the left
        if (spaceLeft >= menuWidth) {
          horizontal = "left";
        } else if (spaceRight >= menuWidth) {
          horizontal = "right";
        } else {
          horizontal = spaceLeft >= spaceRight ? "left" : "right";
        }
      }
      
      // Determine vertical position
      let vertical: "top" | "bottom" = "bottom";
      if (spaceBottom >= menuHeight) {
        vertical = "bottom";
      } else if (spaceTop >= menuHeight) {
        vertical = "top";
      } else {
        // If neither side has enough space, use the side with more space
        vertical = spaceBottom >= spaceTop ? "bottom" : "top";
      }
      
      // Set the final position
      if (vertical === "bottom" && horizontal === "right") {
        setDynamicPosition("bottom");
      } else if (vertical === "bottom" && horizontal === "left") {
        setDynamicPosition("bottom");
      } else if (vertical === "top" && horizontal === "right") {
        setDynamicPosition("top");
      } else if (vertical === "top" && horizontal === "left") {
        setDynamicPosition("top");
      } else {
        setDynamicPosition("bottom");
      }
    }
  }, [isOpen, align, menuPosition]);

  // Determine positioning classes based on menuPosition and align
  const getPositionClasses = () => {
    // If dynamic, use the calculated position
    const pos = menuPosition === "dynamic" ? dynamicPosition : menuPosition;
    
    switch(pos) {
      case "right":
        return "left-full ml-2 bottom-0";
      case "left":
        return "right-full mr-2 bottom-0";
      case "bottom":
        return align === "end" ? "right-0 top-full mt-2" : "left-0 top-full mt-2";
      case "top":
        return align === "end" ? "right-0 bottom-full mb-2" : "left-0 bottom-full mb-2";
      default:
        return "left-0 top-full mt-2";
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="w-9 h-9 rounded-full bg-accent-gradient flex items-center justify-center text-xs font-semibold text-white"
        aria-label="Account menu"
        aria-expanded={isOpen}
      >
        {initial}
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          className={`absolute ${getPositionClasses()} w-52 surface-card rounded-lg shadow-card py-1.5 z-50`}
        >
          <div className="px-3 py-2 border-b border-base-border mb-1">
            <div className="text-sm font-medium truncate">{session?.user?.name || "Your account"}</div>
            <div className="text-xs text-ink-faint truncate">{session?.user?.email}</div>
          </div>
          <MenuLink href="/profile" icon={User} label="Profile" onClick={handleClose} />
          <MenuLink href="/settings" icon={Settings} label="Settings" onClick={handleClose} />
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-sm text-ink-faint hover:text-danger hover:bg-danger/10 transition-colors duration-200"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      )}
    </div>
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