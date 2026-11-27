import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import type { ArchiveEpisode, EpisodeCredit, EpisodeConnection, ArchiveCredit, FilmEdition, FilmRelease, EditionTimelineEvent, ArchiveRecord, ArchiveSource, ArchiveStats, Category, Citation, Evidence, RecordFact, RecordReview, RelatedRecord } from "./types";

let connection: DatabaseSync | undefined;
function database() { return connection ??= new DatabaseSync(join(process.cwd(), "data", "archive.sqlite"), { readOnly: true }); }
type Row = { id: string; category: Category; legacy_id: string | null; slug: string; title: string; summary: string; year: number | null; era: string; continuity: string; review_status: "legacy" | "editorial" };
type RecordRow = Row & { reviewed_at: string | null; facts_json: string; connection_count: number };

function readRecords(filter: string, values: string[], order: string): ArchiveRecord[] {
  const rows = database().prepare(`
    WITH selected AS (SELECT * FROM records ${filter}),
    neighbors AS (
      SELECT l.record_id AS id, l.target_id AS neighbor FROM links l JOIN selected s ON s.id=l.record_id
      UNION
      SELECT l.target_id, l.record_id FROM links l JOIN selected s ON s.id=l.target_id
    ),
    counts AS (SELECT id, COUNT(*) AS amount FROM neighbors GROUP BY id),
    facts AS (
      SELECT f.record_id, json_group_object(f.key, f.value ORDER BY f.key) AS fields
      FROM published_facts f JOIN selected s ON s.id=f.record_id
      WHERE f.review_status <> 'unestablished' GROUP BY f.record_id
    )
    SELECT s.*, v.checked_at AS reviewed_at, coalesce(f.fields,'{}') AS facts_json,
           coalesce(c.amount,0) AS connection_count
    FROM selected s LEFT JOIN record_reviews v ON v.record_id=s.id
    LEFT JOIN facts f ON f.record_id=s.id LEFT JOIN counts c ON c.id=s.id
    ORDER BY ${order}
  `).all(...values) as RecordRow[];
  return rows.map(row => ({
    id: row.id, category: row.category, legacyId: row.legacy_id, slug: row.slug,
    title: row.title, summary: row.summary, year: row.year, era: row.era,
    continuity: row.continuity, reviewStatus: row.review_status, reviewedAt: row.reviewed_at,
    facts: JSON.parse(row.facts_json), connectionCount: row.connection_count,
  }));
}
export function getRecords(category?: Category): ArchiveRecord[] {
  return category
    ? readRecords("WHERE category=?", [category], "coalesce(s.year,9999),s.title")
    : readRecords("", [], "s.title");
}
export function getRecord(category: Category, slugOrId: string): ArchiveRecord | null {
  return readRecords("WHERE category=? AND (slug=? OR legacy_id=?) LIMIT 1", [category,slugOrId,slugOrId], "s.title")[0] ?? null;
}
export function getCitations(id: string): Citation[] {
  return (database().prepare("SELECT source_id,subject_type,subject_key,locator,note,checked_at FROM citations WHERE record_id=? ORDER BY id").all(id) as { source_id: string; subject_type: string; subject_key: string; locator: string; note: string; checked_at: string }[]).map(row=>({ sourceId: row.source_id, subjectType: row.subject_type, subjectKey: row.subject_key, locator: row.locator, note: row.note, checkedAt: row.checked_at }));
}
export function getFacts(id: string): RecordFact[] {
  const citations=getCitations(id);
  return (database().prepare("SELECT key,value,source_id,review_status,assessment_note FROM published_facts WHERE record_id=? ORDER BY key").all(id) as { key: string; value: string; source_id: string; review_status: string; assessment_note: string }[]).map(row => ({ key: row.key, value: row.value, sourceId: row.source_id, reviewStatus: row.review_status, assessmentNote: row.assessment_note, evidence: citations.filter(c=>c.subjectType===(row.review_status==="unestablished"?"fact_assessment":"fact")&&c.subjectKey===row.key) }));
}
export function getSources(recordId?: string): ArchiveSource[] {
  const rows = recordId ? database().prepare("SELECT s.* FROM sources s JOIN record_sources r ON r.source_id=s.id WHERE r.record_id=? ORDER BY s.kind,s.title").all(recordId) : database().prepare("SELECT * FROM sources ORDER BY kind,title").all();
  return (rows as {id:string;title:string;url:string;kind:ArchiveSource["kind"];checked_at:string;note:string;license:string;reuse_basis:string;attribution:string;revision:string}[]).map(row => ({id:row.id,title:row.title,url:row.url,kind:row.kind,checkedAt:row.checked_at,note:row.note,license:row.license,reuseBasis:row.reuse_basis,attribution:row.attribution,revision:row.revision}));
}
type LinkDetail = {fromId: string; toId: string; relation: string; reviewStatus: string; evidence: Evidence[]};

function readLinks(id?: string) {
  const filter = id === undefined ? "" : "WHERE l.record_id=? OR l.target_id=?";
  const rows = database().prepare(`
    SELECT l.rowid AS position, l.record_id AS fromId, l.target_id AS toId,
           l.relation, l.review_status AS reviewStatus, l.source_id AS fallback,
           c.source_id AS sourceId, c.subject_key AS subjectKey, c.locator, c.note, c.checked_at AS checkedAt
    FROM links l LEFT JOIN citations c ON c.record_id=l.record_id AND c.subject_type='link'
      AND c.subject_key=l.record_id || '|' || l.target_id || '|' || l.relation
    ${filter} ORDER BY l.relation,l.record_id,l.target_id,c.id
  `).all(...(id === undefined ? [] : [id,id])) as (Omit<LinkDetail,"evidence"> & Citation & {position:number;fallback:string})[];
  const links = new Map<number, LinkDetail>();
  for (const row of rows) {
    let detail = links.get(row.position);
    if (!detail) {
      detail = {fromId:row.fromId,toId:row.toId,relation:row.relation,reviewStatus:row.reviewStatus,evidence:[]};
      links.set(row.position,detail);
    }
    if (row.sourceId == null) {
      detail.evidence.push({sourceId:row.fallback,locator:"",note:"",checkedAt:""});
    } else {
      const citation: Citation = {sourceId:row.sourceId,subjectType:"link",subjectKey:row.subjectKey,locator:row.locator,note:row.note,checkedAt:row.checkedAt};
      detail.evidence.push(citation);
    }
  }
  return links;
}

export function getConnectionDetails(id?: string) {
  return [...readLinks(id).values()];
}

function relatedIndex(records: Pick<ArchiveRecord,"id"|"title"|"category"|"slug">[], id?: string, links = readLinks(id)) {
  const byId = new Map(records.map(record => [record.id,record]));
  const pairs = new Map<string,Map<string,{record:RelatedRecord; priority:number; incoming:boolean; position:number}>>();
  function add(owner:string, neighbor:string, link:LinkDetail, incoming:boolean, position:number) {
    if (id !== undefined && owner !== id) return;
    const record = byId.get(neighbor);
    if (!record) return;
    let group = pairs.get(owner);
    if (!group) pairs.set(owner,group=new Map());
    const previous = group.get(neighbor);
    const priority = link.reviewStatus === "verified" ? 2 : Number(link.reviewStatus === "reference");
    // At equal review status keep the original query's outgoing-first traversal order.
    if (previous && (previous.priority > priority || (previous.priority === priority &&
        (previous.incoming !== incoming ? incoming : incoming ? previous.position <= position : previous.record.relation <= link.relation)))) return;
    group.set(neighbor,{record:{id:neighbor,category:record.category,slug:record.slug,title:record.title,
      relation:link.relation,reviewStatus:link.reviewStatus,evidence:link.evidence},priority,incoming,position});
  }
  for (const [position,link] of links) {
    add(link.fromId,link.toId,link,false,position);
    if (link.fromId !== link.toId) add(link.toId,link.fromId,link,true,position);
  }
  const result = new Map<string,RelatedRecord[]>();
  for (const [owner,group] of pairs) {
    const neighbors = [...group.values()].map(entry => entry.record);
    neighbors.sort((a,b) => a.category < b.category ? -1 : a.category > b.category ? 1 :
      a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
    result.set(owner,neighbors);
  }
  return result;
}

export function getRelatedIndex(records: ArchiveRecord[]) {
  return relatedIndex(records);
}
function readNeighbors(id: string) {
  return database().prepare(`
    SELECT id,category,slug,title,summary FROM records WHERE id IN (
      SELECT target_id FROM links WHERE record_id=? UNION SELECT record_id FROM links WHERE target_id=?
    )
  `).all(id,id) as Pick<ArchiveRecord,"id"|"title"|"category"|"slug"|"summary">[];
}

export function getRelated(id: string): RelatedRecord[] {
  return relatedIndex(readNeighbors(id),id).get(id) ?? [];
}

export function getRecordConnections(id: string) {
  const records = readNeighbors(id);
  const summaries = new Map(records.map(record => [record.id,record.summary]));
  const links = readLinks(id);
  const neighbors = relatedIndex(records,id,links).get(id) ?? [];
  return {
    related: neighbors.map(record => ({...record,summary:summaries.get(record.id)!})),
    details: [...links.values()],
  };
}
export function getCredits(id: string): ArchiveCredit[] {
  const citations=getCitations(id);
  return (database().prepare("SELECT c.*,p.name,r.slug AS character_slug,e.label AS edition_label FROM credits c JOIN contributors p ON p.id=c.contributor_id LEFT JOIN records r ON r.id=c.character_record_id LEFT JOIN film_editions e ON e.id=c.edition_id WHERE c.record_id=? ORDER BY c.position").all(id) as {id:string;name:string;role:string;character_name:string;character_record_id:string|null;character_slug:string|null;scope:string;note:string;edition_id:string|null;edition_label:string|null}[]).map(row=>({id:row.id,person:row.name,role:row.role,characterName:row.character_name,characterRecordId:row.character_record_id,characterSlug:row.character_slug,scope:row.scope,note:row.note,editionId:row.edition_id,editionLabel:row.edition_label,evidence:citations.filter(c=>c.subjectType==="credit"&&c.subjectKey===row.id)}));
}
export function getReview(id: string): RecordReview | null {
  const row=database().prepare("SELECT * FROM record_reviews WHERE record_id=?").get(id) as {batch_id:string;checked_at:string;scope:string;limitations:string;is_primary:number}|undefined;
  if(!row)return null;
  const issues=database().prepare("SELECT field,status,note FROM review_issues WHERE record_id=? ORDER BY id").all(id) as {field:string;status:string;note:string}[];
  const supplements=database().prepare("SELECT s.scope FROM review_supplements s JOIN review_batches b ON b.id=s.batch_id WHERE s.record_id=? ORDER BY b.checked_at,b.id").all(id) as {scope:string}[];
  return {batchId:row.batch_id,checkedAt:row.checked_at,scope:[row.scope,...supplements.map(s=>s.scope)].join(" "),limitations:JSON.parse(row.limitations),isPrimary:!!row.is_primary,issues};
}
export function getStats(): ArchiveStats {
  const values = Object.fromEntries((database().prepare("SELECT key,value FROM metadata").all() as {key:string;value:string}[]).map(row=>[row.key,row.value]));
  const counts = Object.fromEntries((database().prepare("SELECT category,COUNT(*) AS count FROM records GROUP BY category").all() as {category:Category;count:number}[]).map(row=>[row.category,row.count])) as Record<Category,number>;
  return {total:Object.values(counts).reduce((a,b)=>a+b,0),legacy:Number(values.legacy_records),editorial:Number(values.editorial_records),connections:(database().prepare("SELECT COUNT(*) AS count FROM links").get() as {count:number}).count,counts,importedAt:values.imported_at,reviewedProductions:Number(values.reviewed_productions??0)};
}

type ReleaseRow = { id: string; date: string; date_end: string | null; territory: string; medium: FilmRelease["medium"]; event_type: string; status: FilmRelease["status"]; label: string; note: string };
function releaseFromRow(row: ReleaseRow, citations: Citation[]): FilmRelease {
  return {id:row.id,date:row.date,dateEnd:row.date_end,territory:row.territory,medium:row.medium,eventType:row.event_type,status:row.status,label:row.label,note:row.note,evidence:citations.filter(c=>c.subjectType==="release"&&c.subjectKey===row.id)};
}
export function getUnassignedFilmReleases(recordId: string): FilmRelease[] {
  const citations = getCitations(recordId);
  return (database().prepare('SELECT * FROM release_events WHERE record_id=? AND edition_id IS NULL ORDER BY date,id').all(recordId) as ReleaseRow[]).map(row=>releaseFromRow(row,citations));
}
export function getFilmEditions(recordId:string):FilmEdition[]{
  const citations=getCitations(recordId),originalCredits=getCredits(recordId);
  const rows=database().prepare("SELECT * FROM film_editions WHERE record_id=? ORDER BY year,CASE kind WHEN 'original' THEN 0 ELSE 1 END,id").all(recordId) as {id:string;record_id:string;label:string;year:number;kind:"original"|"revision";summary:string;scope_note:string}[];
  return rows.map(row=>{
    const releases=(database().prepare('SELECT * FROM release_events WHERE edition_id=? ORDER BY date,id').all(row.id) as ReleaseRow[]).map(r=>releaseFromRow(r,citations));
    const extra=(database().prepare('SELECT c.*,p.name FROM edition_credits c JOIN contributors p ON p.id=c.contributor_id WHERE c.edition_id=? ORDER BY c.position').all(row.id) as {id:string;name:string;role:string}[]).map(c=>({id:c.id,person:c.name,role:c.role,characterName:"",characterRecordId:null,characterSlug:null,scope:row.label,note:"",editionId:row.id,editionLabel:row.label,evidence:citations.filter(e=>e.subjectType==="edition_credit"&&e.subjectKey===c.id)}));
    return {id:row.id,label:row.label,year:row.year,kind:row.kind,summary:row.summary,scopeNote:row.scope_note,evidence:citations.filter(c=>c.subjectType==="edition"&&c.subjectKey===row.id),releases,credits:[...originalCredits.filter(c=>c.editionId===row.id),...extra.filter(c=>!originalCredits.some(o=>o.editionId===row.id&&o.person===c.person&&o.role===c.role))]};
  });
}
export function getEditionTimelineEvents():EditionTimelineEvent[]{
  return (database().prepare("SELECT e.id AS edition_id,CASE WHEN e.kind='revision' THEN e.label ELSE x.label END AS label,r.category,r.slug,r.title,x.id,x.date,x.date_end,x.territory,x.medium FROM release_events x LEFT JOIN film_editions e ON e.id=x.edition_id JOIN records r ON r.id=x.record_id WHERE x.status='released' AND ((r.category='films' AND (e.kind='revision' OR x.edition_id IS NULL)) OR (r.category='series' AND NOT (x.date=COALESCE((SELECT value FROM facts WHERE record_id=r.id AND key='release_date'),'') AND x.event_type IN ('series_premiere','television_premiere','platform_launch')))) ORDER BY x.date,x.id").all() as {category:"films"|"series";edition_id:string|null;label:string;slug:string;title:string;id:string;date:string;date_end:string|null;territory:string;medium:FilmRelease["medium"]}[]).map(row=>({category:row.category,editionId:row.edition_id,label:row.label,slug:row.slug,title:row.title,id:row.id,date:row.date,dateEnd:row.date_end,territory:row.territory,medium:row.medium,year:Number(row.date.slice(0,4))}));
}

export function getEpisodes(recordId: string): ArchiveEpisode[] {
  const citations=getCitations(recordId);
  const evidence=(type:string,key:string)=>citations.filter(c=>c.subjectType===type&&c.subjectKey===key);
  const rows=database().prepare("SELECT * FROM episodes WHERE record_id=? ORDER BY season,number_start").all(recordId) as {id:string;season:number;number_start:number;number_end:number;title:string;source_label:string;note:string}[];
  const credits=database().prepare("SELECT c.*,p.name FROM episode_credits c JOIN contributors p ON p.id=c.contributor_id JOIN episodes e ON e.id=c.episode_id WHERE e.record_id=? ORDER BY c.position").all(recordId) as {id:string;episode_id:string;name:string;role:string;credit_line:string}[];
  const links=database().prepare("SELECT l.*,r.category,r.slug,r.title FROM episode_links l JOIN records r ON r.id=l.target_id JOIN episodes e ON e.id=l.episode_id WHERE e.record_id=? ORDER BY r.category,r.title").all(recordId) as {id:string;episode_id:string;category:EpisodeConnection["category"];slug:string;title:string;relation:EpisodeConnection["relation"];note:string;representation:EpisodeConnection["representation"]}[];
  const reviews=database().prepare("SELECT v.* FROM episode_reviews v JOIN episodes e ON e.id=v.episode_id WHERE e.record_id=?").all(recordId) as {episode_id:string;checked_at:string;scope:string;notes:string}[];
  return rows.map(row=>({id:row.id,season:row.season,start:row.number_start,end:row.number_end,title:row.title,sourceLabel:row.source_label,note:row.note,connectionReview:(()=>{const review=reviews.find(r=>r.episode_id===row.id);return review?{checkedAt:review.checked_at,scope:review.scope,notes:JSON.parse(review.notes) as string[],evidence:evidence("episode_review",row.id)}:null;})(),evidence:evidence("episode",row.id),credits:credits.filter(c=>c.episode_id===row.id).map((c):EpisodeCredit=>({id:c.id,person:c.name,role:c.role,creditLine:c.credit_line,evidence:evidence("episode_credit",c.id)})),links:links.filter(l=>l.episode_id===row.id).map(l=>({id:l.id,category:l.category,slug:l.slug,title:l.title,relation:l.relation,note:l.note,representation:l.representation,evidence:evidence("episode_link",l.id)}))}));
}
