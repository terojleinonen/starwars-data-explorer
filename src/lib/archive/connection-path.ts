import {getRecords,getRelatedIndex,getSources} from "@/lib/archive/database";
import {shortestPath} from "@/lib/archive/shortest-path";
import type {ArchiveRecord,RelatedRecord} from "@/lib/archive/types";
export type ConnectionPathResult={nodes:ArchiveRecord[]|null;hops:{from:ArchiveRecord;to:ArchiveRecord;connection:RelatedRecord}[];sources:{id:string;title:string;url:string}[];checkedOnly:boolean};
export function getConnectionPath(start:ArchiveRecord,end:ArchiveRecord,checkedOnly:boolean):ConnectionPathResult{
 const archive = getRecords();
 const records = new Map(archive.map(record => [record.id,record]));
 const adjacent = getRelatedIndex(archive);
 function neighbors(id:string): RelatedRecord[] {
   return (adjacent.get(id) ?? [])
     .filter(link => !checkedOnly || link.reviewStatus === "verified")
     .sort((a,b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
 }
 const ids=shortestPath(start.id,end.id,id=>neighbors(id).map(r=>r.id));
 const nodes=ids?.map(id=>records.get(id)!)??null;
 const hops=ids?.slice(0,-1).map((id,i)=>({from:records.get(id)!,to:records.get(ids[i+1])!,connection:neighbors(id).find(r=>r.id===ids[i+1])!}))??[];
 const sources=new Set(hops.flatMap(h=>h.connection.evidence.map(e=>e.sourceId)));
 return{nodes,hops,sources:getSources().filter(s=>sources.has(s.id)).map(s=>({id:s.id,title:s.title,url:s.url})),checkedOnly};
}
