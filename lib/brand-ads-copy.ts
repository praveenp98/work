import { geminiOn } from "./gemini";
import { higgsfieldOn } from "./higgsfield";
import { SB } from "./sb-ads";

/**
 * One source for what the site says about Brand ads (Sponsored Brands), so every page stays true today.
 * Video lines appear only while video making is switched on (HIGGSFIELD_KEY + GEMINI_API_KEY); product image ads
 * need neither. Brand ads are in Hire Rocco and Rocco Agency only (not Listings, not Reseller). docs/BRAND-ADS.md.
 */
export const videoAdsOn = () => higgsfieldOn() && geminiOn();

const price = () => `$${SB.extraVideoCents / 100}`;

/** Short feature line: pricing cards, persona tabs, llms.txt. */
export function brandAdsShort(): string {
  return videoAdsOn()
    ? `Sponsored Brands ads built for you: a 15-second video made from your real product photo (${SB.videosPerMonth} a month per account, extras ${price()}) or a product image ad, keywords and bids included`
    : "Sponsored Brands product image ads built for you: 3 to 10 of your products under your brand and headline, keywords and bids included";
}

/** Longer description: agency feature card, help answer. */
export function brandAdsLong(): string {
  const video = videoAdsOn()
    ? ` Or a 15-second video ad: Rocco makes the first frame from your real product photo, renders the video, sends it to Amazon's video check and builds the campaign once it passes. ${SB.videosPerMonth} videos a month per account are included; one more is ${price()}.`
    : "";
  return `Rocco builds new Sponsored Brands campaigns after your yes: a product image ad with 3 to 10 of your products under your brand and a headline up to ${SB.headlineMax} characters.${video} Keywords come from the searches that already sell your product, and bids are worked back from price × conversion × target ACoS, so a $38 product starts at about $0.68 a click (your own conversion rate takes over after 30 clicks). Pause turns it off again. Needs Brand Registry.`;
}

/** Home "New in Rocco" card. */
export function brandAdsCard(): { chip: string; text: string } {
  return videoAdsOn()
    ? { chip: "Hire Rocco · Agency", text: `Pick a product. Rocco makes a 15-second video from your real product photo, or a product image ad, picks the keywords from searches that already sell it and sets bids your price can afford. You approve; Pause undoes it. ${SB.videosPerMonth} videos a month per account.` }
    : { chip: "Hire Rocco · Agency", text: "Pick a product. Rocco builds a Sponsored Brands product image ad with 3 to 10 of your products under your brand, picks the keywords from searches that already sell them and sets bids your price can afford. You approve; Pause undoes it." };
}

/** Home brand-owner tab: one objection, answered. */
export function brandAdsObjection(): { q: string; a: string; link: { href: string; label: string } } {
  return {
    q: videoAdsOn() ? "Can Rocco make my Sponsored Brands ads, even video?" : "Can Rocco make my Sponsored Brands ads?",
    a: `Yes, on Hire Rocco. ${videoAdsOn() ? `A 15-second video from your real product photo (${SB.videosPerMonth} a month per account, more at $${SB.extraVideoCents / 100}) or a product image ad.` : "A product image ad with 3 to 10 of your products under your brand and headline."} Keywords come from the searches that already sell, bids are worked back from your price so a $38 product starts at about $0.68 a click, and nothing goes live until you approve. Needs Brand Registry.`,
    link: { href: "/help/what-rocco-does-not-do", label: "What Rocco does and doesn't do" },
  };
}

/** What Rocco still doesn't do on the ad side. */
export const BRAND_ADS_LIMITS = "Rocco doesn't change Sponsored Brands campaigns you made yourself, and doesn't do Sponsored Display.";
