import RecordTabs from "@/components/record-tabs";
import { RememberMemory } from "@/components/memory-journey";
import { connectionSnapshot } from "@/lib/archive/connection-snapshot";
import RecordConstellation from "@/components/record-constellation";
import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  getEpisodes,
  getCitations,
  getFilmEditions,
  getUnassignedFilmReleases,
  getCredits,
  getFacts,
  getRecord,
  getRecords,
  getRelated,
  getReview,
  getSources,
} from "@/lib/archive/database";
import { categories, formatFact, labelFor } from "@/lib/archive/config";
import {
  categoryKeys,
  recordHref,
  sourceKindLabel,
  type Category,
} from "@/lib/archive/types";
import EvidenceLinks from "@/components/archive/evidence-links";
import EpisodeGuide from "@/components/archive/episode-guide";
import FilmVersions from "@/components/archive/film-versions";
import ArchiveAtmosphere from "@/components/archive/atmosphere";
import ArchiveGlyph from "@/components/archive/glyph";
import { Arrow } from "@/components/icons";
import ArchiveLabel, {
  departmentFor,
} from "@/components/archive/archive-label";

type Props = { params: Promise<{ category: string; id: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return getRecords().flatMap((record) => [
    { category: record.category, id: record.slug },
    ...(record.legacyId
      ? [{ category: record.category, id: record.legacyId }]
      : []),
  ]);
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, id } = await params;
  if (!categoryKeys.includes(category as Category)) return {};
  const record = getRecord(category as Category, id);
  return { title: `${record?.title ?? "Record"} — The Galactic Memory` };
}
export default async function RecordPage({ params }: Props) {
  const { category: key, id } = await params;
  if (!categoryKeys.includes(key as Category)) notFound();
  const category = key as Category,
    record = getRecord(category, id);
  if (!record) notFound();
  if (id !== record.slug) permanentRedirect(recordHref(record));
  const config = categories[category],
    facts = getFacts(record.id),
    sources = getSources(record.id),
    related = getRelated(record.id),
    credits = getCredits(record.id),
    review = getReview(record.id),
    citations = getCitations(record.id),
    editions = getFilmEditions(record.id),
    otherReleases = getUnassignedFilmReleases(record.id),
    episodes = getEpisodes(record.id);
  const personnelFields = new Set([
    "composer",
    "creator",
    "creator_context",
    "executive_producer",
    "head_writer",
    "director",
    "writer",
    "producer",
    "cinematography",
    "editing",
  ]);
  const sourceIndex = new Map(
    sources.map((source, index) => [source.id, index + 1]),
  );
  const identity = related.filter((other) => other.relation === "identity");
  const highlights = config.fields
    .filter((key) => record.facts[key])
    .slice(0, 4);
  const checkedFacts = facts.filter(
    (f) => f.reviewStatus === "verified",
  ).length;
  const checkedLinks = related.filter(
    (r) => r.reviewStatus === "verified",
  ).length;
  const cast = credits.filter((c) => c.characterName),
    crew = credits.filter((c) => !c.characterName);
  const sections = [
    { id: "attributes", label: "Recorded details" },
    ...(editions.length || otherReleases.length
      ? [{ id: "versions", label: "Versions & releases" }]
      : []),
    ...(credits.length ? [{ id: "credits", label: "Cast & creators" }] : []),
    ...(episodes.length ? [{ id: "episodes", label: "Episodes" }] : []),
    { id: "connections", label: `Connections (${related.length})` },
    { id: "references", label: `Sources (${sources.length})` },
  ];
  const sectionNumber = (id: string) =>
    String(sections.findIndex((s) => s.id === id) + 1).padStart(2, "0");
  const connectionNumber = sectionNumber("connections"),
    sourceNumber = sectionNumber("references");
  const creditNames = new Map(
    [...credits, ...editions.flatMap((e) => e.credits)].map((c) => [
      c.id,
      `${c.person} — ${c.role}`,
    ]),
  );
  const sourceUses = citations.map((c) => ({
    ...c,
    label:
      c.subjectType === "summary"
        ? "Original archive description"
        : c.subjectType === "fact"
          ? labelFor(c.subjectKey)
          : c.subjectType === "fact_assessment"
            ? `Field assessment: ${labelFor(c.subjectKey)}`
            : c.subjectType === "record_metadata"
              ? `Profile context: ${labelFor(c.subjectKey)}`
              : c.subjectType === "credit" || c.subjectType === "edition_credit"
                ? (creditNames.get(c.subjectKey) ?? "Production credit")
                : c.subjectType === "episode"
                  ? "Episode title and numbering"
                  : c.subjectType === "episode_credit"
                    ? "Episode writing credit"
                    : c.subjectType === "episode_link"
                      ? "Selected episode connection"
                      : c.subjectType === "episode_review"
                        ? "Episode connection review scope"
                        : c.subjectType === "edition"
                          ? "Film edition"
                          : c.subjectType === "release"
                            ? "Release event"
                            : "Universe connection",
  }));
  const reviewDate = review
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(new Date(review.checkedAt))
    : null;
  return (
    <article
      className={`archive-page cinematic-archive dossier-page theme-${category}`}
      data-department={departmentFor(category)}
      style={{ "--archive-accent": config.accent } as CSSProperties}
    >
      <ArchiveAtmosphere theme={category} />
      <div className="archive-breadcrumb">
        <Link href="/#archive" prefetch={false}>
          The archive
        </Link>
        <span>/</span>
        <Link href={`/${category}`} prefetch={false}>
          {config.label}
        </Link>
        <span>/</span>
        <span>{record.title}</span>
      </div>
      <div className="dossier-hero">
        <div>
          <p className="eyebrow">
            {config.motif} / {record.legacyId?.padStart(3, "0") ?? "EDITORIAL"}
          </p>
          <h1>{record.title}</h1>
          <Link
            className="desk-pin"
            href={`/research?add=${encodeURIComponent(record.id)}`}
          >
            ＋ Add to research desk
          </Link>
          <div className="dossier-tags">
            {record.year && <span>{record.year}</span>}
            {record.era !== "Not classified" && <span>{record.era}</span>}
            <span>{record.continuity}</span>
            <span className="dossier-source-status">
              {review
                ? "Selected details checked"
                : editions.length
                  ? "Edition history added"
                  : record.reviewStatus === "legacy"
                    ? "Original collection"
                    : "Official reference added"}
            </span>
          </div>
          {record.summary && (
            <p className="dossier-summary">
              {record.summary}{" "}
              <EvidenceLinks
                evidence={citations.filter((c) => c.subjectType === "summary")}
                index={sourceIndex}
                label="archive description"
              />
            </p>
          )}
        </div>
        <div className="dossier-insignia">
          <ArchiveGlyph category={category} />
          <span>UNIVERSE / {config.index}</span>
        </div>
      </div>
      <RememberMemory
        record={{
          id: record.id,
          title: record.title,
          href: recordHref(record),
          category: record.category,
        }}
      />
      <RecordTabs
        record={{
          id: record.id,
          title: record.title,
          href: recordHref(record),
          category: record.category,
        }}
        connectionCount={related.length}
        sourceCount={sources.length}
        connections={
          <>
            <RecordConstellation
              key={record.id}
              {...connectionSnapshot(record)}
            />
            <details className="record-connection-index">
              <summary>Complete connection index &amp; evidence</summary>
              <section id="connections" className="dossier-section">
                <div className="archive-section-heading">
                  <p className="eyebrow">
                    {connectionNumber} / FOLLOW THE THREADS
                  </p>
                  <h2>A connected universe.</h2>
                </div>
                {related.length === 0 ? (
                  <div className="connections-pending">
                    <p>
                      Connections for this newer entry are being researched.
                    </p>
                    <Link href={`/${category}`} prefetch={false}>
                      Explore more {config.label.toLowerCase()} <Arrow />
                    </Link>
                  </div>
                ) : (
                  <>
                    <p className="record-context">
                      Checked connections have individual references. Other
                      imported links remain pending; series-level appearances do
                      not establish an appearance in every episode.
                    </p>
                    {categoryKeys
                      .filter((group) =>
                        related.some((other) => other.category === group),
                      )
                      .map((group) => (
                        <div
                          className="relation-group"
                          key={group}
                          data-department={departmentFor(group)}
                        >
                          <h3>
                            <ArchiveLabel
                              type={departmentFor(group)}
                              label={categories[group].label}
                            />
                            <span>
                              {
                                related.filter(
                                  (other) => other.category === group,
                                ).length
                              }
                            </span>
                          </h3>
                          <div className="relation-links sourced-relations">
                            {related
                              .filter((other) => other.category === group)
                              .map((other) => (
                                <div
                                  className="sourced-relation"
                                  key={other.id}
                                >
                                  <Link
                                    href={recordHref(other)}
                                    prefetch={false}
                                  >
                                    <span>{other.title}</span>
                                    <Arrow diagonal />
                                  </Link>
                                  <div>
                                    <span
                                      className="detail-review-status"
                                      data-status={other.reviewStatus}
                                      data-checked={
                                        other.reviewStatus === "verified"
                                      }
                                    >
                                      {other.reviewStatus === "verified"
                                        ? "Connection checked"
                                        : other.reviewStatus === "legacy"
                                          ? "Review pending"
                                          : "Reference added"}
                                    </span>
                                    <EvidenceLinks
                                      evidence={other.evidence}
                                      index={sourceIndex}
                                      label={`connection to ${other.title}`}
                                    />
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      ))}
                  </>
                )}
              </section>
            </details>
          </>
        }
        details={
          <>
            {review && (
              <aside className="review-note" aria-label="Review scope">
                <div>
                  <p className="eyebrow">CHECKED {reviewDate?.toUpperCase()}</p>
                  <h2>A source for each checked detail.</h2>
                  <p>
                    {category === "films" || category === "series"
                      ? "Selected production facts, credits and connections are checked individually. Each reference identifies the detail it supports."
                      : "This profile has a scoped review. Its description, checked details and selected connections have individual references; other information may still be incomplete."}
                  </p>
                </div>
                <div>
                  <p>
                    {checkedFacts} checked details · {credits.length} selected
                    credits · {checkedLinks} checked connections
                  </p>
                  <details>
                    <summary>Review scope & open questions</summary>
                    <p className="review-full-scope">{review.scope}</p>
                    <ul>
                      {review.limitations.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                      {review.issues
                        .filter((issue) => issue.status === "pending")
                        .map((issue) => (
                          <li key={issue.field}>{issue.note}</li>
                        ))}
                    </ul>
                  </details>
                </div>
              </aside>
            )}
            <nav
              className="record-detail-jumps"
              aria-label="Recorded detail sections"
            >
              {sections
                .filter((s) => !["connections", "references"].includes(s.id))
                .map((s) => (
                  <a key={s.id} href={`#${s.id}`}>
                    {s.label}
                  </a>
                ))}
            </nav>
            <div className="dossier-content">
              <div className="dossier-main">
                <section id="attributes" className="dossier-section">
                  <div className="archive-section-heading">
                    <p className="eyebrow">01 / THE RECORD</p>
                    <h2>Details, in focus.</h2>
                  </div>
                  {facts.some((f) => f.reviewStatus === "legacy") && (
                    <p className="record-context">
                      Imported values remain marked “Review pending” until
                      individually checked. A reference elsewhere on this page
                      does not verify them.
                    </p>
                  )}
                  {facts.some((f) => f.reviewStatus === "unestablished") && (
                    <p className="record-context">
                      Some imported values could not be established from the
                      reviewed sources. They are withheld below; the original
                      import and review history are retained.
                    </p>
                  )}
                  <dl className="dossier-facts">
                    {facts.map((fact) => (
                      <div
                        key={fact.key}
                        data-department={
                          personnelFields.has(fact.key)
                            ? "person"
                            : departmentFor(category)
                        }
                      >
                        <dt>
                          {fact.key === "release_date"
                            ? category === "films"
                              ? "Original US theatrical release"
                              : "Original US release"
                            : labelFor(fact.key)}{" "}
                          <EvidenceLinks
                            evidence={
                              fact.evidence.length
                                ? fact.evidence
                                : [
                                    {
                                      sourceId: fact.sourceId,
                                      locator: "",
                                      note: "",
                                      checkedAt: "",
                                    },
                                  ]
                            }
                            index={sourceIndex}
                            label={labelFor(fact.key)}
                          />
                        </dt>
                        <dd>
                          {fact.key === "opening_video_url" ? (
                            <a
                              className="opening-source-link"
                              href={fact.value}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Watch the official opening <Arrow diagonal />
                              <span className="sr-only">
                                {" "}
                                (opens in a new tab)
                              </span>
                            </a>
                          ) : (
                            formatFact(fact.key, fact.value)
                          )}
                          <span
                            className="detail-review-status"
                            data-status={fact.reviewStatus}
                            data-checked={fact.reviewStatus === "verified"}
                          >
                            {fact.reviewStatus === "verified"
                              ? "Checked with sources"
                              : fact.reviewStatus === "legacy"
                                ? "Review pending"
                                : fact.reviewStatus === "unestablished"
                                  ? "Reviewed · unresolved"
                                  : "Reference added"}
                          </span>
                          {fact.assessmentNote && (
                            <small className="fact-assessment-note">
                              {fact.assessmentNote}
                            </small>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {identity.length > 0 && (
                    <div className="identity-note">
                      <span>CONNECTED IDENTITY</span>
                      <p>
                        The original archive has separate profiles for Anakin
                        Skywalker and Darth Vader. They describe the same
                        person; the imported attributes are preserved in their
                        original profiles.
                      </p>
                      {identity.map((other) => (
                        <Link
                          key={other.id}
                          href={recordHref(other)}
                          prefetch={false}
                        >
                          {other.title} <Arrow diagonal />
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
                {(editions.length > 0 || otherReleases.length > 0) && (
                  <FilmVersions
                    isSeries={category === "series"}
                    editions={editions}
                    otherReleases={otherReleases}
                    sourceIndex={sourceIndex}
                    sectionNumber={sectionNumber("versions")}
                  />
                )}
                {credits.length > 0 && (
                  <section id="credits" className="dossier-section">
                    <div className="archive-section-heading">
                      <p className="eyebrow">
                        {sectionNumber("credits")} / PEOPLE BEHIND THE STORY
                      </p>
                      <h2>Cast &amp; creators.</h2>
                    </div>
                    <p className="record-context">
                      {category === "films" && editions.length
                        ? "Selected original-production credits. Revision work has its own credits in Versions & releases. This is not a complete end-credit transcript."
                        : "Selected, individually sourced credits. Roles, language and episode or season scope are kept separate. This is not a complete end-credit transcript."}
                    </p>
                    {[
                      ["Selected cast", cast],
                      ["Selected creators & crew", crew],
                    ].map(([heading, items]) => (
                      <div className="credit-group" key={heading as string}>
                        <h3>
                          <ArchiveLabel
                            type="person"
                            label={heading as string}
                          />
                        </h3>
                        <ul className="credit-list">
                          {(items as typeof credits).map((credit) => (
                            <li key={credit.id}>
                              <div>
                                <strong>{credit.person}</strong>
                                <span>
                                  {credit.role}
                                  {credit.characterName && (
                                    <>
                                      {" "}
                                      ·{" "}
                                      {credit.characterSlug ? (
                                        <Link
                                          href={`/people/${credit.characterSlug}`}
                                          prefetch={false}
                                        >
                                          {credit.characterName}
                                        </Link>
                                      ) : (
                                        credit.characterName
                                      )}
                                    </>
                                  )}
                                </span>
                                {credit.scope && <small>{credit.scope}</small>}
                                {credit.note && <small>{credit.note}</small>}
                              </div>
                              <EvidenceLinks
                                evidence={credit.evidence}
                                index={sourceIndex}
                                label={`${credit.person}, ${credit.role}`}
                              />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </section>
                )}
                {episodes.length > 0 && (
                  <EpisodeGuide
                    episodes={episodes}
                    sourceIndex={sourceIndex}
                    sectionNumber={sectionNumber("episodes")}
                    countingRule={
                      record.facts.episode_count_rule ??
                      "Each numbered episode is counted once."
                    }
                  />
                )}
              </div>
              <aside className="dossier-sidebar">
                <p className="eyebrow">AT A GLANCE</p>
                <div className="dossier-sidebar-title">
                  <ArchiveLabel
                    type={departmentFor(category)}
                    label={`${config.singular} record`}
                  />
                </div>
                <dl>
                  {highlights.map((key) => (
                    <div key={key}>
                      <dt>
                        {key === "release_date"
                          ? category === "films"
                            ? "Original US theatrical release"
                            : "Original US release"
                          : labelFor(key)}
                      </dt>
                      <dd>{formatFact(key, record.facts[key])}</dd>
                    </div>
                  ))}
                </dl>
                <div className="sidebar-connection-count">
                  <strong>{related.length}</strong>
                  <span>RECORDED CONNECTIONS</span>
                </div>
                <Link href={`/${category}`} prefetch={false}>
                  Back to {config.label.toLowerCase()} <Arrow />
                </Link>
              </aside>
            </div>
          </>
        }
        sources={
          <div className="record-source-panel">
            <section
              id="references"
              className="dossier-section dossier-references"
            >
              <div className="archive-section-heading">
                <p className="eyebrow">{sourceNumber} / TRACE THE SOURCE</p>
                <h2>Where the record comes from.</h2>
              </div>
              {sources.map((source, index) => {
                const uses = sourceUses.filter((c) => c.sourceId === source.id);
                return (
                  <div
                    className="source-entry"
                    id={`source-${source.id}`}
                    key={source.id}
                  >
                    <span className="source-entry-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <span className="source-kind">
                        {sourceKindLabel(source.kind)}
                      </span>
                      <h3>{source.title}</h3>
                      <p>{source.note}</p>
                      {source.reuseBasis && (
                        <p className="source-use-note">
                          <strong>{source.license}</strong> · Checked{" "}
                          {source.checkedAt}
                          <br />
                          {source.reuseBasis}
                          {source.revision && (
                            <>
                              <br />
                              Revision {source.revision} · {source.attribution}
                            </>
                          )}
                        </p>
                      )}
                      {uses.length > 0 && (
                        <details className="source-evidence">
                          <summary>
                            Evidence on this record ({uses.length})
                          </summary>
                          <ul>
                            {uses.map((use, i) => (
                              <li key={i}>
                                <strong>{use.label}</strong>
                                <span>{use.locator}</span>
                                {use.note && <span>{use.note}</span>}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      <a href={source.url} target="_blank" rel="noreferrer">
                        Open source <Arrow diagonal />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </div>
                  </div>
                );
              })}
              <Link className="text-link" href="/sources" prefetch={false}>
                Read the collection methodology <Arrow diagonal />
              </Link>
            </section>
          </div>
        }
      />
    </article>
  );
}
