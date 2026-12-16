import { describe, expect, it } from "vitest";
import { addComment, reviewItems, upsertReview } from "./review";
import type { Workspace } from "./store/types";

const cr = (id: string, slot: string, at: string, kind = "listing", status = "ready") => ({ id, at, by: "x", account: "a1", sku: "link-B0X", kind, status, images: [`https://s/${id}.png`], concept: { slot, title: `T${slot}`, why: "", prompt: "", negative: "", aspect: "1:1" } });

describe("review", () => {
  const ws = { id: "w", amazon: { creatives: [cr("1", "2", "2026-12-16T01"), cr("2", "2", "2026-12-16T02"), cr("3", "banner", "2026-12-16T01", "aplus"), cr("4", "3", "2026-12-16T01", "listing", "failed")] } } as unknown as Workspace;
  it("keeps the newest image per slot, listing before A+, failed left out", () => {
    expect(reviewItems(ws.amazon!.creatives as never, "a1", "link-B0X")).toEqual(["2", "3"]);
  });
  it("one link per product: sharing again keeps the key and comments", () => {
    const r = upsertReview(ws, { account: "a1", sku: "link-B0X", name: "Yelsi", title: "T", bullets: "a\n\nb" });
    expect(r.copy.bullets).toEqual(["a", "b"]);
    expect(addComment(r, { name: "Sam", target: "title", text: "Shorter please" })).toMatchObject({ target: "title", name: "Sam" });
    expect(addComment(r, { target: "nope", text: "hi there" })).toMatchObject({ target: "general", name: "Team" });
    expect(addComment(r, { text: " " })).toBe("Write a comment first.");
    const again = upsertReview(ws, { account: "a1", sku: "link-B0X", name: "Yelsi", title: "T2", bullets: [] });
    expect(again.key).toBe(r.key);
    expect(again.comments).toHaveLength(2);
    expect(ws.reviews).toHaveLength(1);
  });
});
