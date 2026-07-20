"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import type { TmdbPersonDetails } from "@/lib/providers/tmdb";

export default function PersonPage() {
  const params = useParams<{ id: string }>();
  const [person, setPerson] = useState<TmdbPersonDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/person/${params.id}`)
      .then((r) => r.json())
      .then((d) => setPerson(d.person ?? null))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="px-6 md:px-8 py-10 max-w-4xl mx-auto flex gap-6">
        <div className="skeleton w-40 aspect-[2/3] rounded-lg shrink-0" />
        <div className="flex-1">
          <div className="skeleton h-8 w-1/2 mb-4" />
          <div className="skeleton h-4 w-full mb-2" />
          <div className="skeleton h-4 w-2/3" />
        </div>
      </div>
    );
  }

  if (!person) {
    return (
      <div className="px-6 py-10 max-w-2xl mx-auto text-center">
        <p className="text-ink-soft">Couldn&apos;t find that person.</p>
      </div>
    );
  }

  const lifespan = [person.birthday, person.deathday].filter(Boolean).join(" – ");

  return (
    <div className="px-6 md:px-8 py-10 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row gap-6 mb-10">
        <div className="relative w-32 sm:w-40 aspect-[2/3] rounded-lg overflow-hidden bg-base-raised border border-base-border shrink-0 shadow-lg mx-auto sm:mx-0">
          {person.profileUrl ? (
            <Image src={person.profileUrl} alt="" fill sizes="160px" className="object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-ink-faint text-3xl font-display">
              {person.name.slice(0, 1)}
            </div>
          )}
        </div>

        <div className="min-w-0 text-center sm:text-left">
          <h1 className="font-display text-3xl font-semibold leading-tight">{person.name}</h1>
          {person.knownForDepartment && <p className="text-ink-soft text-sm mt-1">{person.knownForDepartment}</p>}
          <div className="flex flex-wrap justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-ink-faint mt-2">
            {lifespan && <span>{lifespan}</span>}
            {person.placeOfBirth && <span>{person.placeOfBirth}</span>}
          </div>

          {(person.homepage || person.imdbUrl) && (
            <div className="flex justify-center sm:justify-start gap-2 mt-4">
              {person.imdbUrl && (
                <a
                  href={person.imdbUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-base-raised border border-base-border text-ink-soft hover:text-ink hover:border-accent-dim transition-colors duration-200"
                >
                  IMDb <ExternalLink size={11} />
                </a>
              )}
              {person.homepage && (
                <a
                  href={person.homepage}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-base-raised border border-base-border text-ink-soft hover:text-ink hover:border-accent-dim transition-colors duration-200"
                >
                  Website <ExternalLink size={11} />
                </a>
              )}
            </div>
          )}

          {person.biography && (
            <p className="text-ink-soft text-sm leading-relaxed mt-4 max-w-2xl whitespace-pre-line line-clamp-[12]">
              {person.biography}
            </p>
          )}
        </div>
      </div>

      {person.credits.length > 0 && (
        <div>
          <h2 className="text-[11px] font-semibold tracking-wider text-ink-faint mb-3 uppercase">Known for</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4">
            {person.credits.map((c, i) => (
              <a
                key={`${c.id}-${i}`}
                href={`https://www.themoviedb.org/${c.mediaType}/${c.id}`}
                target="_blank"
                rel="noreferrer"
                className="group"
              >
                <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-base-raised border border-base-border mb-1.5">
                  {c.posterUrl && (
                    <Image
                      src={c.posterUrl}
                      alt=""
                      fill
                      sizes="160px"
                      className="object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="text-xs font-medium text-ink truncate">{c.title}</div>
                <div className="text-[11px] text-ink-faint truncate">{c.character || c.job || (c.year ? String(c.year) : "")}</div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
