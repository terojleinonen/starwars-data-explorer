import { ArchiveKey } from "@/components/archive/archive-label";
import ArchiveAtmosphere from "@/components/archive/atmosphere";
import Link from "next/link";
import type { Metadata } from "next";
import { getSources, getStats } from "@/lib/archive/database";
import { sourceKindLabel } from "@/lib/archive/types";
import { Arrow } from "@/components/icons";

export const metadata: Metadata = {
  title: "Sources & Provenance — The Galactic Memory",
};
export default function SourcesPage() {
  const stats = getStats(),
    sources = getSources();
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "Europe/Helsinki",
  }).format(new Date(stats.importedAt));
  return (
    <div
      className="archive-page cinematic-archive sources-page"
      data-department="source"
    >
      <ArchiveAtmosphere theme="archive" />
      <div className="archive-breadcrumb">
        <Link href="/#archive" prefetch={false}>
          The archive
        </Link>
        <span>/</span>
        <span>Sources & provenance</span>
      </div>
      <div className="collection-hero">
        <div>
          <p className="eyebrow">09 / THE COLLECTION NOTES</p>
          <h1>
            <span>EVERY RECORD.</span>
            <span className="accent-text">AN ORIGIN.</span>
          </h1>
          <p className="collection-description">
            A good archive shows where its information comes from — and where
            the work is still unfinished.
          </p>
        </div>
      </div>
      <ArchiveKey />
      <div className="source-summary-grid">
        <div>
          <span>ORIGINAL COLLECTION</span>
          <strong>{stats.legacy}</strong>
          <p>
            Preserved records. Unreviewed fields remain labelled; selected facts
            now have their own checked references.
          </p>
        </div>
        <div>
          <span>EDITORIAL ADDITIONS</span>
          <strong>{stats.editorial}</strong>
          <p>
            New screen entries and supporting universe profiles with public
            references.
          </p>
        </div>
        <div>
          <span>COLLECTION CAPTURED</span>
          <strong className="date-stat">{date}</strong>
          <p>
            The imported collection is stored independently of the old website.
          </p>
        </div>
      </div>
      <section className="source-methodology">
        <div>
          <p className="eyebrow">HOW TO READ A RECORD</p>
          <h2>Provenance comes first.</h2>
        </div>
        <div>
          <h3>Original collection</h3>
          <p>
            The six collections were copied once from the previous website,
            whose upstream provider was swapi.info. A stored snapshot, a
            response checksum and an import report preserve that origin. The new
            pages read our own database. They do not call the old site or SWAPI.
          </p>
          <h3>What remains unverified</h3>
          <p>
            The import preserves attributes and relationships; it does not
            establish their original fact references, continuity or reuse
            licence. These records are marked for review. Narrative opening
            crawls were excluded. A source link is evidence of origin, not
            blanket permission to republish material.
          </p>
          <h3>Official references and original writing</h3>
          <p>
            New screen entries use public Lucasfilm and StarWars.com pages for
            basic production metadata. Their short introductions are written for
            this archive. Official posters, screenshots and source prose have
            not been copied. The cover designs are our own illustrative
            graphics.
          </p>
          <h3>Scoped fact checking</h3>
          <p>
            {stats.reviewedProductions} productions have received a scoped
            review. Checked facts, selected credits and checked connections
            carry individual citations with source locators and review dates.
            Other imported fields remain pending. This does not mean an entire
            page or every episode has been verified. Original snapshots remain
            unchanged, and corrections are recorded separately.
          </p>
          <h3>Episodes and writing credits</h3>
          <p>
            Episode inventories retain their counting rule: a combined guide or
            streaming item may cover two numbered story parts. WGA final writing
            roles are kept separate from series staff lists, and credit-decision
            dates are not premiere dates. Selected episode appearances have
            their own references; a whole-series connection is never assigned
            automatically to every episode.
          </p>
          <h3>Open data and reference sources</h3>
          <p>
            The pilot retains selected Wikidata statements under CC0 with pinned
            revisions. AFI and official production pages are reference sources,
            not general licences to copy prose or imagery. Source entries
            distinguish these uses. Opening videos are linked; narrative crawl
            transcripts are not stored.
          </p>
          <h3>Separate questions, separate fields</h3>
          <p>
            Lucas and Disney describe creative eras. Canon, outside-canon
            material and unassessed legacy values are kept separate. An original
            name profile is not automatically a unique person: Anakin and
            Vader’s legacy profiles are explicitly connected.
          </p>
        </div>
      </section>
      <section className="source-registry">
        <div className="archive-section-heading">
          <p className="eyebrow">THE SOURCE REGISTER</p>
          <h2>Open the references.</h2>
        </div>
        {sources.map((source) => (
          <div key={source.id} className="registry-row">
            <div>
              <span className="source-kind">
                {sourceKindLabel(source.kind)}
              </span>
              <h3>{source.title}</h3>
              <p>{source.note}</p>
              {source.reuseBasis && (
                <p>
                  <strong>{source.license}</strong> · Checked {source.checkedAt}
                  <br />
                  {source.reuseBasis}
                </p>
              )}
            </div>
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${source.title} (opens in a new tab)`}
            >
              <Arrow diagonal />
            </a>
          </div>
        ))}
      </section>
    </div>
  );
}
