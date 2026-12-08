import { deleteSchedule } from "../datadoe-sync";
import type { AmazonStop, Store, Workspace } from "../store/types";
import { stoppedFor } from "./stops";

/**
 * After a stop: delete Rocco's recurring DataDoe exports for the accounts in scope, so nothing keeps reading Amazon on
 * Rocco's behalf. The schedule ids are forgotten too (the next pull after a lift creates fresh exports as usual).
 * DataDoe's own nightly fetch is outside Rocco's control (asked them for a pause API).
 */
export async function stopDataDoeSchedules(store: Store, stop: AmazonStop): Promise<{ deleted: number; failed: number }> {
  let deleted = 0, failed = 0;
  const teams = await store.listAmazonWorkspaces();
  for (const ws of teams) {
    const sched = ws.amazon?.schedules;
    if (!sched) continue;
    const hit = (ws.amazon?.accounts ?? []).filter((a) => stoppedFor([stop], { workspaceId: ws.id, accountIds: [a.id] })).map((a) => a.id);
    if (!hit.length) continue;
    const next: NonNullable<NonNullable<Workspace["amazon"]>["schedules"]> = { ...sched };
    for (const id of hit) {
      for (const sid of Object.values(sched[id] ?? {})) {
        // Deleting a schedule reads nothing from Amazon, so it goes through even for a stopped account (no account id in the URL).
        if (await deleteSchedule(sid).catch(() => false)) deleted++; else failed++;
      }
      delete next[id];
    }
    await store.saveWorkspace({ ...ws, amazon: { ...ws.amazon!, schedules: next } });
  }
  return { deleted, failed };
}
