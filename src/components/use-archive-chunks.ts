"use client";
import { useEffect, useState } from "react";
import type { Neighborhood } from "@/lib/archive/graph-chunks";
import type { Evidence } from "@/lib/archive/types";

type Sources = {id:string; title:string; url:string}[];
type EvidenceChunk = {
  details: {fromId:string;toId:string;relation:string;evidence:Evidence[]}[];
  neighbors: Record<string,Evidence[]>;
  sources: Sources;
};
type Chunks = {"archive-graph":Neighborhood;"archive-evidence":EvidenceChunk};
const requests = new Map<string,Promise<unknown>>();

function load<K extends keyof Chunks>(kind:K,id:string):Promise<Chunks[K]> {
  const url = "/"+kind+"/"+encodeURIComponent(id);
  let pending = requests.get(url);
  if (!pending) {
    pending = fetch(url).then(response => {
      if (!response.ok) throw new Error("Archive request failed");
      return response.json();
    }).catch(error => { requests.delete(url); throw error; });
    requests.set(url,pending);
  }
  return pending as Promise<Chunks[K]>;
}

export function useArchiveChunks<K extends keyof Chunks>(kind:K,ids:string[]) {
  const key = JSON.stringify(ids);
  const [attempt,retry] = useState(0);
  const [result,setResult] = useState<{key:string;data:Chunks[K][];failed:boolean}>();
  useEffect(() => {
    let active = true;
    const keys:string[] = JSON.parse(key);
    if (keys.length) Promise.all(keys.map(id => load(kind,id))).then(data => {
      if (active) setResult({key,data,failed:false});
    }).catch(() => { if (active) setResult({key,data:[],failed:true}); });
    return () => { active = false; };
  },[kind,key,attempt]);
  const current = result?.key === key ? result : undefined;
  return {data:current?.data ?? [],failed:current?.failed ?? false,loading:ids.length>0 && !current,
    retry:() => { setResult(undefined); retry(n => n+1); }};
}
