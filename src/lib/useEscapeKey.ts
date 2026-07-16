import { useEffect } from "react";

/**
 * Calls onClose when Escape is pressed, while active is true. Used by every
 * dropdown menu and modal in the app so Escape consistently closes whatever
 * is open, without each component re-implementing its own key listener.
 */
export function useEscapeKey(onClose: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [active, onClose]);
}
