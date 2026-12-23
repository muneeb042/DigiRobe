"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { api, messageOf } from "@/lib/api";
import type { Entry, Garment, Look } from "@/lib/types";
import type { Profile } from "@/server/db/schema";
import { useUi } from "./ui";

export type AppData = {
  user: { name: string; email: string; isDemo: boolean }; items: Garment[]; looks: Look[]; entries: Entry[]; collections: { id: string; name: string }[]; profile: Profile; today: string;
  services: { claude: boolean; removeBg: boolean };
};
type Ctx = AppData & { byId: Map<string, Garment>; refreshing: boolean; refresh: () => void };
const Data = createContext<Ctx | null>(null);
export function DataProvider({ value, children }: { value: AppData; children: ReactNode }) {
  const router = useRouter();
  const [refreshing, start] = useTransition();
  const refresh = useCallback(() => start(() => router.refresh()), [router]);
  const byId = useMemo(() => new Map(value.items.map((i) => [i.id, i])), [value.items]);
  const all = useMemo(() => ({ ...value, byId, refreshing, refresh }), [value, byId, refreshing, refresh]);
  return <Data.Provider value={all}>{children}</Data.Provider>;
}
export const useData = () => useContext(Data)!;

/** Runs a change against the API, then refreshes the page's data and says what happened. */
export function useAct() {
  const { toast } = useUi();
  const { refresh } = useData();
  const [busy, setBusy] = useState<string | null>(null);
  const act = useCallback(async <T,>(key: string, run: () => Promise<T>, done?: string | ((r: T) => void), undo?: () => Promise<unknown>): Promise<T | undefined> => {
    setBusy(key);
    try {
      const r = await run();
      refresh();
      if (typeof done === "string") toast(done, undo ? { action: { label: "Undo", run: () => void undo().then(refresh, (e) => toast(messageOf(e), { bad: true })) } } : {});
      else done?.(r);
      return r;
    } catch (e) { toast(messageOf(e), { bad: true }); return undefined; }
    finally { setBusy(null); }
  }, [refresh, toast]);
  return { act, busy, api };
}
