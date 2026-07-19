"use client";

import { Section, Prose, PillRow, Fact, PersonRow, ExternalLinksRow, InfoPanel } from "./shared";
import type { OpenLibraryRichDetails } from "@/lib/providers/openLibrary";

export default function OpenLibrarySections({ data }: { data: OpenLibraryRichDetails }) {
  const facts: Fact[] = [
    { label: "First published", value: data.firstPublishDate },
    { label: "Editions", value: data.editionCount || null },
    { label: "Subjects", value: data.subjects.length || null },
  ];

  const externalLinks = [
    ...data.links.map((l) => ({ label: l.title, url: l.url })),
    { label: "Open Library", url: data.url },
  ];

  return (
    <>
      {data.description && (
        <Section title="Description">
          <Prose>{data.description}</Prose>
        </Section>
      )}

      {data.authors.length > 0 && (
        <Section title="Author(s)">
          <PersonRow people={data.authors.map((a) => ({ name: a.name, subtitle: a.birthDate ? `b. ${a.birthDate}` : null, imageUrl: a.photoUrl, href: a.url }))} />
          {data.authors.some((a) => a.bio) && (
            <div className="flex flex-col gap-3 mt-4">
              {data.authors.filter((a) => a.bio).map((a) => (
                <div key={a.name}>
                  <div className="text-xs font-medium text-ink mb-1">{a.name}</div>
                  <p className="text-ink-soft text-sm leading-relaxed">{a.bio}</p>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section title="Details">
        <InfoPanel facts={facts} />
      </Section>

      {data.subjects.length > 0 && (
        <Section title="Subjects">
          <PillRow items={data.subjects.slice(0, 30)} />
        </Section>
      )}

      {(data.subjectPeople.length > 0 || data.subjectPlaces.length > 0 || data.subjectTimes.length > 0) && (
        <Section title="Also indexed by">
          <div className="flex flex-col gap-2.5">
            {data.subjectPeople.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-1">People</div>
                <PillRow items={data.subjectPeople.slice(0, 15)} />
              </div>
            )}
            {data.subjectPlaces.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-1">Places</div>
                <PillRow items={data.subjectPlaces.slice(0, 15)} />
              </div>
            )}
            {data.subjectTimes.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-1">Time periods</div>
                <PillRow items={data.subjectTimes.slice(0, 15)} />
              </div>
            )}
          </div>
        </Section>
      )}

      {data.editions.length > 0 && (
        <Section title={`Editions (${data.editionCount})`}>
          <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
            {data.editions.map((e) => (
              <div key={e.key} className="surface-card rounded-card p-3 flex flex-col gap-2 w-[180px] shrink-0">
                <div className="flex gap-2.5">
                  {e.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.coverUrl} alt="" className="w-10 h-14 rounded object-cover shrink-0 bg-base-raised" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink truncate">{e.title || data.title}</div>
                    <div className="text-[11px] text-ink-faint">{e.publishDate}</div>
                  </div>
                </div>
                <div className="text-[11px] text-ink-faint flex flex-wrap gap-x-2">
                  {e.publishers.length > 0 && <span className="truncate">{e.publishers.join(", ")}</span>}
                  {e.format && <span>{e.format}</span>}
                  {e.pageCount && <span>{e.pageCount}p</span>}
                  {e.languages.length > 0 && <span>{e.languages.join(", ")}</span>}
                </div>
                {(e.isbn13 || e.isbn10) && (
                  <div className="text-[10px] text-ink-faint">ISBN {e.isbn13 || e.isbn10}</div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="External links">
        <ExternalLinksRow links={externalLinks} />
      </Section>
    </>
  );
}
