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
  const [addType, setAddType] = useState<MediaType>(MEDIA_TYPES[0]);

  useEscapeKey(() => setOpen(false), open);

  return (
    <>
      <div className="md:hidden fixed bottom-20 right-4 z-40">
        <button
          onClick={() => setOpen(true)}
          className="w-14 h-14 rounded-full bg-accent text-white flex items-center justify-center shadow-glow"
          aria-label="Add media"
        >
          <Plus size={22} />
        </button>
      </div>

      {open && (
        <AddItemModal
          type={addType}
          onTypeChange={setAddType}
          onClose={() => setOpen(false)}
          onAdded={() => {
            setOpen(false);
            router.push(`/library/${MEDIA_CONFIG[addType].slug}`);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
