"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { MediaType } from "@prisma/client";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import AddItemModal from "./AddItemModal";
import { useEscapeKey } from "@/lib/useEscapeKey";

export default function MobileFab() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [addType, setAddType] = useState<MediaType | null>(null);

  useEscapeKey(() => setOpen(false), open);
  useEscapeKey(() => setAddType(null), addType !== null);

  return (
    <>
      <div className="md:hidden fixed bottom-20 right-4 z-40">
        <button
          onClick={() => setOpen((v) => !v)}
          className="w-14 h-14 rounded-full bg-accent text-white flex items-center justify-center shadow-glow"
          aria-label="Add media"
        >
          <Plus size={22} />
        </button>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <div className="absolute bottom-16 right-0 w-44 surface-card rounded-lg shadow-card py-1.5 z-50">
              {MEDIA_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => {
                    setAddType(type);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-sm text-ink-soft hover:bg-base-raised hover:text-ink"
                >
                  Add {MEDIA_CONFIG[type].labelSingular.toLowerCase()}
                </button>
              ))}
            </div>
          </>
        )}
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
    </>
  );
}
