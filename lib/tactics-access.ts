import { cookies } from "next/headers";
import { getStore } from "./store";
import type { Workspace } from "./store/types";
import { unseal } from "./vault";
import { loadWorkspace } from "./workspace";

/** The team this browser holds (sealed rocco_team cookie), or null. Reads the store only when there is a cookie. */
export async function browserTeam(): Promise<{ ws: Workspace; token: string } | null> {
  const token = unseal((await cookies()).get("rocco_team")?.value);
  const store = token ? getStore() : null;
  const ws = store ? await loadWorkspace(store, token!).catch(() => null) : null;
  return ws ? { ws, token: token! } : null;
}
