import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { getRecords, getSources, getRelatedIndex } from "@/lib/archive/database";
import type { Citation, Evidence, RecordFact } from "@/lib/archive/types";

export function getAtlasData(mode: "history" | "galaxy" | "war", records=getRecords(), related=getRelatedIndex(records)){
 const db=new DatabaseSync(join(process.cwd(),"data","archive.sqlite"),{readOnly:true});
 try {
 const citations = db.prepare(`
   SELECT record_id, source_id AS sourceId, subject_type AS subjectType, subject_key AS subjectKey,
          locator,note,checked_at AS checkedAt
   FROM citations WHERE subject_type IN ('summary','link','fact') ORDER BY id
 `).all() as (Citation & {record_id:string})[];
 const evidenceBySubject = new Map<string,Citation[]>();
 const summaries = new Map<string,Citation[]>();
 for (const {record_id,...citation} of citations) {
   const summary = citation.subjectType === "summary";
   const index = summary ? summaries : evidenceBySubject;
   const key = summary ? record_id : JSON.stringify([record_id,citation.subjectType,citation.subjectKey]);
   const group = index.get(key);
   if (group) group.push(citation);
   else index.set(key,[citation]);
 }
 const evidenceFor = (id:string,type:string,key:string) => evidenceBySubject.get(JSON.stringify([id,type,key])) ?? [];
 const facts = db.prepare(`
   SELECT record_id,key,value,source_id AS sourceId,review_status AS reviewStatus,assessment_note AS assessmentNote
   FROM published_facts WHERE review_status='verified' AND key IN ('region','system','location','location_type','site_type')
   ORDER BY record_id,key
 `).all() as (Omit<RecordFact,"evidence"> & {record_id:string})[];
 const geography = new Map<string,RecordFact[]>();
 for (const {record_id,...fields} of facts) {
   const fact = {...fields,evidence:evidenceFor(record_id,"fact",fields.key)};
   const group = geography.get(record_id);
   if (group) group.push(fact);
   else geography.set(record_id,[fact]);
 }
 const worlds=records.filter(r=>r.category==="planets").map(record=>({record,geography:mode === "history" ? [] : geography.get(record.id) ?? [],connectionCount:(related.get(record.id) ?? []).filter(r=>r.reviewStatus==="verified").length}));
 const works=records.filter(r=>r.category==="films"||r.category==="series").map(record=>({record,worldIds:(related.get(record.id) ?? []).filter(r=>r.category==="planets"&&r.reviewStatus==="verified").map(r=>r.id),evidence:summaries.get(record.id) ?? []}));
 const relations=["attacked","occupied","temporarily_occupied","deployed_at","fought_on","destroyed_near","destroyed","captured","invaded","defends","staged_at","led_mission_on","operated_above","operated_at","operated_from","targeted"];
 const rows=db.prepare(`SELECT l.record_id,l.target_id,l.relation,l.source_id FROM links l JOIN records a ON a.id=l.record_id JOIN records b ON b.id=l.target_id WHERE l.review_status='verified' AND (a.category='planets' OR b.category='planets') AND l.relation IN (${relations.map(()=>"?").join(",")}) ORDER BY a.title,b.title`).all(...relations) as {record_id:string;target_id:string;relation:string;source_id:string}[];
 const operations=rows.map((r,i)=>{const key=`${r.record_id}|${r.target_id}|${r.relation}`;const evidence:Evidence[]=evidenceFor(r.record_id,"link",key);return {id:`operation-${i}`,from:r.record_id,to:r.target_id,relation:r.relation,evidence:evidence.length?evidence:[{sourceId:r.source_id,locator:"",note:"",checkedAt:""}]};});
 const actorIds = new Set(operations.flatMap(operation => [operation.from, operation.to]));
 const directory = records.filter(record => mode === "history" || (mode === "war" && actorIds.has(record.id)))
   .map(({id, title, category, slug}) => ({id, title, category, slug}));
 return {records:directory, worlds, works, operationCount:operations.length, operations:mode === "war" ? operations : [],sources:getSources().map(s=>({id:s.id,title:s.title,url:s.url}))};
 } finally { db.close(); }
}
export type AtlasData=ReturnType<typeof getAtlasData>;
