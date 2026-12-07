import { describe, expect, it } from "vitest";
import { buildImageRequest, geminiAspect, parseImageResponse } from "./gemini";

const PNG = Buffer.from("fake-png").toString("base64");

describe("buildImageRequest", () => {
  it("sends text + inline product photo and asks for an image back", () => {
    const r = buildImageRequest({ prompt: "Mug on a kitchen counter", negative: "people", refs: [{ mimeType: "image/jpeg", data: "AAAA" }], aspect: "1:1" });
    const parts = r.contents[0].parts as Record<string, unknown>[];
    expect(r.contents[0].role).toBe("user");
    expect(parts[0].text).toContain("Mug on a kitchen counter");
    expect(parts[0].text).toContain("Do not add any text");
    expect(parts[0].text).toContain("Avoid: people");
    expect(parts[1]).toEqual({ inlineData: { mimeType: "image/jpeg", data: "AAAA" } });
    expect(r.generationConfig.responseModalities).toEqual(["IMAGE"]);
    expect(r.generationConfig.imageConfig).toEqual({ aspectRatio: "1:1", imageSize: "2K" });
  });
  it("keeps at most 3 reference photos and maps Amazon A+ aspects", () => {
    const ref = { mimeType: "image/png", data: "B" };
    const r = buildImageRequest({ prompt: "x", refs: [ref, ref, ref, ref], aspect: "7:9", size: "1K" });
    expect(r.contents[0].parts).toHaveLength(4);
    expect(r.generationConfig.imageConfig).toEqual({ aspectRatio: "3:4", imageSize: "1K" });
    expect(geminiAspect("9:7")).toBe("4:3");
    expect(geminiAspect("weird")).toBe("1:1");
  });
});

describe("parseImageResponse", () => {
  it("reads image parts and skips thought parts (Google docs shape)", () => {
    const r = parseImageResponse({
      candidates: [{ content: { parts: [
        { text: "planning", thought: true },
        { inlineData: { mimeType: "image/png", data: PNG }, thought: true },
        { text: "Here is your image" },
        { inlineData: { mimeType: "image/png", data: PNG } },
      ] }, finishReason: "STOP" }],
    });
    expect(r.ok).toBe(true);
    expect(r.images).toHaveLength(1);
    expect(r.images[0].mimeType).toBe("image/png");
    expect(r.images[0].data.toString()).toBe("fake-png");
  });
  it("accepts snake_case inline_data", () => {
    const r = parseImageResponse({ candidates: [{ content: { parts: [{ inline_data: { mime_type: "image/jpeg", data: PNG } }] } }] } as never);
    expect(r.ok).toBe(true);
    expect(r.images[0].mimeType).toBe("image/jpeg");
  });
  it("reports a blocked prompt", () => {
    const r = parseImageResponse({ promptFeedback: { blockReason: "SAFETY" } });
    expect(r.ok).toBe(false);
    expect(r.blocked).toBe(true);
  });
  it("reports an image safety stop", () => {
    const r = parseImageResponse({ candidates: [{ content: { parts: [] }, finishReason: "IMAGE_SAFETY" }] });
    expect(r.ok).toBe(false);
    expect(r.blocked).toBe(true);
  });
  it("reports an API error", () => {
    const r = parseImageResponse({ error: { message: "API key not valid", status: "INVALID_ARGUMENT" } });
    expect(r.ok).toBe(false);
    expect(r.error).toContain("API key not valid");
  });
  it("fails cleanly with no image", () => {
    const r = parseImageResponse({ candidates: [{ content: { parts: [{ text: "sorry" }] }, finishReason: "STOP" }] });
    expect(r.ok).toBe(false);
    expect(r.images).toHaveLength(0);
  });
});
