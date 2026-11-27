"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import MemoryComparison from "@/components/memory-comparison";
import { shortestPath } from "@/lib/archive/shortest-path";
import type { connectionSnapshot } from "@/lib/archive/connection-snapshot";
import type { ConnectionPathResult } from "@/lib/archive/connection-path";

type Entry = {id:string;title:string;category:string;href:string;legacyId:string|null};
type Snapshot = ReturnType<typeof connectionSnapshot>;
type Result = {left:Snapshot;right:Snapshot;pathResult?:ConnectionPathResult};
type Index = Record<string,[string,number][]>;
async function json<T>(url:string,signal:AbortSignal):Promise<T> {
  const response = await fetch(url,{signal});
  if (!response.ok) throw new Error("Archive request failed");
  return response.json();
}

async function load(records:Entry[],left:Entry,right:Entry,path:boolean,checkedOnly:boolean,signal:AbortSignal):Promise<Result> {
  const pending = new Map<string,Promise<Snapshot>>();
  function snapshot(entry:Entry) {
    let request = pending.get(entry.id);
    if (!request) {
      request = json<Snapshot>("/api/connections"+entry.href,signal);
      pending.set(entry.id,request);
    }
    return request;
  }
  const [first,last,index] = await Promise.all([
    snapshot(left),snapshot(right),path ? json<Index>("/compare/path-index",signal) : undefined,
  ]);
  if (!index) return {left:first,right:last};
  const ids = shortestPath(left.id,right.id,id =>
    (index[id] ?? []).filter(([,checked]) => !checkedOnly || checked).map(([neighbor]) => neighbor));
  const byId = new Map(records.map(record => [record.id,record]));
  const steps = await Promise.all((ids ?? []).map(id => snapshot(byId.get(id)!)));
  const hops = steps.slice(1).map((next,i) => ({
    from:steps[i].record,to:next.record,connection:steps[i].related.find(link => link.id===next.record.id)!,
  }));
  const used = new Set(hops.flatMap(hop => hop.connection.evidence.map(item => item.sourceId)));
  const sources = new Map(steps.flatMap(step => step.sources).filter(s => used.has(s.id)).map(s => [s.id,s]));
  return {left:first,right:last,pathResult:{nodes:ids ? steps.map(s => s.record) : null,hops,sources:[...sources.values()],checkedOnly}};
}

export default function Comparison({records}:{records:Entry[]}) {
  const params = useSearchParams();
  const resolve = (value:string|null) => records.find(r => r.href==="/"+value ||
    (r.legacyId && r.category+"/"+r.legacyId===value));
  const leftKey = params.get("left"), rightKey = params.get("right");
  const selectedLeft = resolve(leftKey), selectedRight = resolve(rightKey);
  const left = selectedLeft ?? resolve("people/leia-organa")!;
  const right = selectedRight ?? resolve(left.href==="/people/luke-skywalker" ? "people/leia-organa" : "people/luke-skywalker")!;
  const invalid = Boolean((leftKey && !selectedLeft) || (rightKey && !selectedRight));
  if (params.getAll("left").length>1 || params.getAll("right").length>1)
    return <main>Choose one record for each side of the comparison.</main>;
  const path=params.get("mode")==="path", checkedOnly=params.get("scope")==="checked";
  return <Loaded key={JSON.stringify([left.id,right.id,path,checkedOnly])} {...{records,left,right,path,checkedOnly,invalid}} />;
}

function Loaded({records,left,right,path,checkedOnly,invalid}:{records:Entry[];left:Entry;right:Entry;path:boolean;checkedOnly:boolean;invalid:boolean}) {
  const [result,setResult] = useState<Result>();
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(records,left,right,path,checkedOnly,controller.signal).then(value => {
      if (!controller.signal.aborted) setResult(value);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  },[records,left,right,path,checkedOnly,attempt]);
  if (failed) return <main>Could not load the comparison. <button onClick={() => {setFailed(false);setAttempt(n=>n+1);}}>Retry</button></main>;
  if (!result) return <main aria-busy="true">Loading comparison…</main>;
  return <MemoryComparison {...result} records={records} invalid={invalid} />;
}
