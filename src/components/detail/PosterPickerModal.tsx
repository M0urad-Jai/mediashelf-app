"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Check } from "lucide-react";
import { useEscapeKey } from "@/lib/useEscapeKey";

export default function PosterPickerModal({
  posters,
  currentUrl,
  onSelect,
  onClose,
}: {
  posters: string[];
  currentUrl: string | null;
  onSelect: (url: string) => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEscapeKey(onClose, true);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        className="bg-[#0f0f10] border border-base-border rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-base-border shrink-0">
          <h2 className="font-display text-base font-semibold">Choose a poster</h2>
          <button onClick={onClose} className="text-ink-faint hover:text-ink-soft transition-colors duration-200">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {posters.map((url) => {
              const selected = url === currentUrl;
              return (
                <button
                  key={url}
                  onClick={() => {
                    onSelect(url);
                    onClose();
                  }}
                  className={`relative aspect-[2/3] rounded-lg overflow-hidden border-2 transition-colors duration-200 ${
                    selected ? "border-accent" : "border-transparent hover:border-accent-dim"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  {selected && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-accent flex items-center justify-center">
                      <Check size={12} className="text-white" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
