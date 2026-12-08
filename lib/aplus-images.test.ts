import { describe, expect, it } from "vitest";
import { aplusImageDocument, aplusPartProblems, cropFor, imageDims, sizeOf } from "./aplus-images";

const png = (w: number, h: number) => { const b = new Uint8Array(32); b.set([0x89, 0x50, 0x4e, 0x47]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
const crop = { size: { width: 300, height: 300 }, offset: { x: 0, y: 0 } };
const part = (slot: string, extra = {}) => ({ slot, headline: `${slot} head`, body: `${slot} body`, fileId: "11111111-1111-4111-8111-111111111111", crop, alt: slot, ...extra });

describe("A+ images → A+ page", () => {
  it("reads PNG size and centre-crops to the module shape", () => {
    expect(imageDims(png(2752, 1536))).toEqual({ w: 2752, h: 1536 });
    expect(cropFor(2752, 1536, sizeOf("banner"))).toEqual({ size: { width: 2483, height: 1536 }, offset: { x: 134, y: 0 } });
    expect(cropFor(2048, 2048, sizeOf("feature2"))).toEqual({ size: { width: 2048, height: 2048 }, offset: { x: 0, y: 0 } });
    expect(cropFor(200, 200, sizeOf("story"))).toBeNull(); // below Amazon's 300×300
  });
  it("builds header + three-image + side-image modules with fileIds and text in A+ fields", () => {
    const doc = aplusImageDocument([part("banner"), part("feature1", { section: "Why lifters love it" }), part("feature2"), part("feature3"), part("story")], "US", "Rocco A+");
    expect(doc.contentModuleList.map((m) => m.contentModuleType)).toEqual(["STANDARD_HEADER_IMAGE_TEXT", "STANDARD_THREE_IMAGE_TEXT", "STANDARD_SINGLE_SIDE_IMAGE"]);
    const three = doc.contentModuleList[1].standardThreeImageText as Record<string, { image: { fileId: string }; headline: { value: string } }> & { headline: { value: string } };
    expect(three.headline.value).toBe("Why lifters love it");
    expect(three.block2.image.fileId).toMatch(/^1111/);
    expect(doc.locale).toBe("en-US");
  });
  it("refuses text Amazon rejects and incomplete sets", () => {
    expect(aplusPartProblems([part("banner"), part("feature1")])).toMatch(/three feature/);
    expect(aplusPartProblems([part("banner", { body: "Best seller in journals" }), part("feature1"), part("feature2"), part("feature3")])).toMatch(/best seller/i);
    expect(aplusPartProblems([part("banner"), part("feature1"), part("feature2"), part("feature3")])).toBeNull();
  });
});
