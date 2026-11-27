"use client";
import type { ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import ResearchDesk from "@/components/research-desk";

export default function QueryView(
  props: Omit<ComponentProps<typeof ResearchDesk>, "initialRecord">,
) {
  const initialRecord = useSearchParams().get("add") ?? undefined;
  return <ResearchDesk {...props} initialRecord={initialRecord} />;
}
