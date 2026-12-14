import { describe, expect, it } from "vitest";
import { brandSiteText, brandUrls, parseBrandPage } from "./brand-site";

const html = `<html><head><title>Habit Nest | Workouts You Can Finish</title><style>.a{color:red}</style></head><body>
<header><nav>Shop Login</nav></header>
<main>
  <img src="https://cdn.example/logo.png" alt="Logo with the text Habit Nest">
  <h2>12 Guided Weightlifting Workouts</h2><p>Each month you receive a spiral journal with 12 structured workouts that fit most gyms with standard equipment and keep you progressing.</p>
  <img src="//cdn.example/files/journal_400x400.jpg" alt="A spiral notebook on a gym bench">
  <img src="https://images.unsplash.com/photo-1?w=900" alt="A green leaf">
  <img src="https://cdn.example/stars.png" alt="Five orange stars">
  <h3>No Guilt. No Restarting.</h3><p>Miss a workout? You don&rsquo;t start over. Just pick up where you left off.</p>
  <script>var x = "Buy now";</script>
</main>
<footer>Privacy policy</footer></body></html>`;

describe("brand page reader", () => {
  it("keeps the page's visible text in order and its content photos (no logos, stars or stock fillers)", () => {
    const s = parseBrandPage(html, "https://habitnest.com/pages/x");
    expect(s.title).toBe("Habit Nest | Workouts You Can Finish");
    const text = s.sections.join(" ");
    expect(text).toContain("12 Guided Weightlifting Workouts");
    expect(text).toContain("You don’t start over");
    expect(text).not.toMatch(/Buy now|Privacy|Shop Login/);
    expect(s.images).toEqual([{ url: "https://cdn.example/files/journal_800x.jpg", alt: "A spiral notebook on a gym bench" }]);
    expect(brandSiteText(s)).toContain("Photos on the page (in order): A spiral notebook on a gym bench");
  });
  it("only reads links the seller pasted, never Amazon or local addresses", () => {
    expect(brandUrls("make it like https://habitnest.com/pages/weightlifting-challenge.")).toEqual(["https://habitnest.com/pages/weightlifting-challenge"]);
    expect(brandUrls("see https://www.amazon.com/dp/B01 and http://localhost:3000/x and http://10.0.0.1/a and https://amzn.to/x")).toEqual([]);
    expect(brandUrls("no link here")).toEqual([]);
    expect(brandUrls("http://brand.example/a")).toEqual(["https://brand.example/a"]);
  });
});
