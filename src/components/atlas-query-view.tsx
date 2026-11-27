"use client";
import { useSearchParams } from "next/navigation";
import type { AtlasData } from "@/lib/archive/atlas-data";
import GalacticAtlas from "./galactic-atlas";

export default function AtlasQueryView({mode, data, workIds}: {
  mode: "history" | "galaxy" | "war";
  data: AtlasData;
  workIds: Record<string, string[]>;
}) {
  const query = useSearchParams();
  const world = query.get("world") ?? undefined;
  const record = mode === "history" ? query.get("record") ?? undefined : undefined;
  const returnTo = mode === "history" ? query.get("returnTo") ?? undefined : undefined;
  const selected = record && data.records.find(item => item.id === record);
  const context = selected ? {record: selected, workIds: workIds[selected.id]} : undefined;
 const safeReturn=returnTo&&returnTo.length<16000&&/^\/(films|series|people|planets|starships|vehicles|species)\/[a-z0-9-]+(?:[?#]|$)/.test(returnTo)?returnTo:undefined;
 return <GalacticAtlas key={`${mode}-${world??record??"default"}`} initialMode={mode} initialWorld={world} initialFilm={record} data={data} context={context} returnTo={safeReturn}/>;
}
