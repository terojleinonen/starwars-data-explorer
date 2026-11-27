"use client";
import type { ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import MemoryNetwork from "@/components/memory-network";

export default function QueryView(
  props: Omit<ComponentProps<typeof MemoryNetwork>, "initialRecord">,
) {
  const initialRecord = useSearchParams().get("record") ?? undefined;
  return (
    <MemoryNetwork
      key={initialRecord}
      {...props}
      initialRecord={initialRecord}
    />
  );
}
