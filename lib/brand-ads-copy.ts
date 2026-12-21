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

/** What Rocco still doesn't do on the ad side. */
export const BRAND_ADS_LIMITS = "Rocco doesn't change Sponsored Brands campaigns you made yourself, and doesn't do Sponsored Display.";
