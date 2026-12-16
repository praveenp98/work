import { describe, expect, it } from "vitest";
import { asinFromLink, manualListing, parseAmazonPage } from "./amazon-page";

describe("any Amazon product link", () => {
  it("reads the ASIN from the links sellers paste", () => {
    expect(asinFromLink("https://www.amazon.com/Habit-Nest-Journal/dp/B0ABCDEFGH/ref=sr_1_1?keywords=x")).toEqual({ asin: "B0ABCDEFGH", url: "https://www.amazon.com/dp/B0ABCDEFGH" });
    expect(asinFromLink("https://amazon.co.uk/gp/product/b0abcdefgh")?.url).toBe("https://www.amazon.co.uk/dp/B0ABCDEFGH");
    expect(asinFromLink("B0ABCDEFGH")?.asin).toBe("B0ABCDEFGH");
    expect(asinFromLink("https://evil.example/dp/B0ABCDEFGH")).toBeNull();
    expect(asinFromLink("https://www.amazon.com/s?k=journal")).toBeNull();
    expect(asinFromLink("not a link")).toBeNull();
  });

  it("takes the title, bullets, brand and gallery photos (one per photo, gallery order)", () => {
    const html = `<span id="productTitle" class="a-size-large"> Weightlifting Journal &amp; Planner </span>
      <a id="bylineInfo" href="/stores/x">Visit the Habit Nest Store</a>
      <div id="feature-bullets"><ul><li><span>Track every lift for 12 weeks</span></li><li><span>Make sure this fits by entering your model number.</span></li><li><span>Durable hardcover</span></li></ul></div></div>
      <script>'colorImages': { 'initial': A.$.parseJSON('[{"hiRes":"https:\\/\\/m.media-amazon.com\\/images\\/I\\/71aaa._AC_SL1500_.jpg","large":"x"},{"hiRes":"https://m.media-amazon.com/images/I/71bbb._AC_SL1500_.jpg"},{"hiRes":"https://m.media-amazon.com/images/I/71aaa._AC_SL1000_.jpg"}]')}</script>`;
    const p = parseAmazonPage(html, "B0ABCDEFGH")!;
    expect(p.title).toBe("Weightlifting Journal & Planner");
    expect(p.brand).toBe("Habit Nest");
    expect(p.bullets).toEqual(["Track every lift for 12 weeks", "Durable hardcover"]);
    expect(p.images).toEqual(["https://m.media-amazon.com/images/I/71aaa._AC_SL1500_.jpg", "https://m.media-amazon.com/images/I/71bbb._AC_SL1500_.jpg"]);
    expect(parseAmazonPage("<html>robot check</html>", "B0ABCDEFGH")).toBeNull();
  });

  it("a typed-in product is a preview-only listing", () => {
    const l = manualListing("B0ABCDEFGH", " Journal ", "- one\n• two\n\nthree");
    expect(l).toMatchObject({ sku: "link-B0ABCDEFGH", title: "Journal", bullets: ["one", "two", "three"] });
  });
});
