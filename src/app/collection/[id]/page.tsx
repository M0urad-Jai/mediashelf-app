"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { MediaType } from "@prisma/client";
import { MEDIA_CONFIG } from "@/lib/mediaConfig";
import { useToast } from "@/components/ToastProvider";
import RelatedAddDialog from "@/components/detail/RelatedAddDialog";
import type { RelatedItemRef } from "@/components/detail/shared";
import type { TmdbCollectionDetails } from "@/lib/providers/tmdb";

export default function CollectionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const [collection, setCollection] = useState<TmdbCollectionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [pendingRelated, setPendingRelated] = useState<RelatedItemRef | null>(null);
  const [addingRelated, setAddingRelated] = useState(false);

  useEffect(() => {
    fetch(`/api/collection/${params.id}`)
      .then((r) => r.json())
      .then((d) => setCollection(d.collection ?? null))
      .finally(() => setLoading(false));
  }, [params.id]);

  // Same "check the library first, ask before adding" behavior as
  // recommendations/similar on the item detail page — a collection is
  // just a curated list of external titles, not automatically yours.
  async function handleOpenMember(member: TmdbCollectionDetails["parts"][number]) {
    if (openingId) return;
    setOpeningId(member.id);
    const ref: RelatedItemRef = {
      externalSource: "TMDB",
      externalId: String(member.id),
      type: "MOVIE" as MediaType,
      title: member.title,
      creator: null,
      year: member.year,
      genre: null,
      coverUrl: member.posterUrl,
      overview: member.overview,
      externalUrl: `https://www.themoviedb.org/movie/${member.id}`,
    };
    try {
      const search = new URLSearchParams({ externalSource: ref.externalSource, externalId: ref.externalId });
      const res = await fetch(`/api/items/find-or-create?${search}`);
      const data = await res.json();
      if (res.ok && data.item) {
        router.push(`/library/${MEDIA_CONFIG[data.item.type as MediaType].slug}/${data.item.id}`);
        return;
      }
      setPendingRelated(ref);
    } catch {
      toast.push("Couldn't check that title", "error");
    } finally {
      setOpeningId(null);
    }
  }

  async function confirmAdd() {
    if (!pendingRelated || addingRelated) return;
    setAddingRelated(true);
    try {
      const res = await fetch("/api/items/find-or-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingRelated),
      });
      const data = await res.json();
      if (!res.ok || !data.item) {
        toast.push("Couldn't add that title", "error");
        return;
      }
      setPendingRelated(null);
      router.push(`/library/${MEDIA_CONFIG[data.item.type as MediaType].slug}/${data.item.id}`);
    } finally {
      setAddingRelated(false);
    }
  }

  if (loading) {
    return (
      <div className="px-6 md:px-8 py-10 max-w-5xl mx-auto">
        <div className="skeleton h-8 w-2/3 mb-4" />
        <div className="skeleton h-4 w-1/3 mb-8" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton aspect-[2/3] rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="px-6 py-10 max-w-2xl mx-auto text-center">
        <p className="text-ink-soft">Couldn&apos;t find that collection.</p>
      </div>
    );
  }

  return (
    <div className="relative">
      {collection.backdropUrl && (
        <div className="absolute inset-x-0 top-0 h-[280px] -z-10 overflow-hidden pointer-events-none">
          <Image src={collection.backdropUrl} alt="" fill sizes="100vw" priority className="object-cover scale-110 blur-2xl opacity-50 contrast-105" />
          <div className="absolute inset-0 bg-gradient-to-b from-base/10 via-base/70 to-base" />
        </div>
      )}

      <div className="relative px-6 md:px-8 py-10 max-w-5xl mx-auto">
        <div className="flex items-start gap-5 mb-10">
          {collection.posterUrl && (
            <div className="relative w-24 sm:w-32 aspect-[2/3] rounded-lg overflow-hidden bg-base-raised border border-base-border shrink-0 shadow-lg">
              <Image src={collection.posterUrl} alt="" fill sizes="128px" className="object-cover" />
            </div>
          )}
          <div className="min-w-0 pt-2">
            <h1 className="font-display text-3xl font-semibold leading-tight">{collection.name}</h1>
            <p className="text-ink-faint text-sm mt-1">{collection.parts.length} titles</p>
            {collection.overview && <p className="text-ink-soft text-sm leading-relaxed mt-3 max-w-2xl">{collection.overview}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
          {collection.parts.map((member) => (
            <button
              key={member.id}
              onClick={() => handleOpenMember(member)}
              disabled={openingId === member.id}
              className="text-left group"
            >
              <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-base-raised border border-base-border mb-2">
                {member.posterUrl && (
                  <Image
                    src={member.posterUrl}
                    alt=""
                    fill
                    sizes="200px"
                    className="object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                )}
                {openingId === member.id && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  </div>
                )}
              </div>
              <div className="text-sm font-medium text-ink truncate">{member.title}</div>
              {member.year && <div className="text-xs text-ink-faint">{member.year}</div>}
            </button>
          ))}
        </div>

        <Link href="/library/movies" className="inline-block text-ink-faint text-sm hover:text-ink-soft mt-10">
          ← Back to Movies
        </Link>
      </div>

      {pendingRelated && (
        <RelatedAddDialog item={pendingRelated} busy={addingRelated} onConfirm={confirmAdd} onCancel={() => setPendingRelated(null)} />
      )}
    </div>
  );
}
