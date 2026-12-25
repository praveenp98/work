import type { TermLite } from "../rules/terms";
import type { Finding, Metrics, Proposal } from "../rules/types";
import type { LogEntry } from "../rules/log-types";
export type { LogEntry };

export interface BrandSettings {
  targetAcos?: number; // fraction
  breakevenAcos?: number; // fraction
  minClicks?: number;
  protectedTerms?: string[]; // never negated (brand names, hero keywords)
  brandTerms?: string[]; // extra brand names (the account name is always one); bids on brand keywords are never lowered
  allowBrandCuts?: boolean; // owner opted in to lowering bids on brand keywords
  protectedCampaigns?: string[]; // launch / ranking / brand-defense campaigns: never auto-negated
  goals?: { match: string; goal: "profit" | "balance" | "growth" }[]; // goal per product (lib/rules/settings.ts targetFor)
  notes?: string; // owner's strategy notes, fed to every AI answer (lib/strategy.ts)
  mainGoal?: "profit" | "balance" | "growth"; // account-wide strategy
  monthlyAdBudget?: number; // ceiling: budget raises stop here (lib/rules/budget.ts)
  /** Per-client strategy (lib/strategy.ts respectStrategy): a launch holds cuts; a season holds budget cuts until its end. */
  phase?: "launch" | "seasonal";
  phaseUntil?: string; // ISO date; the phase ends here
  /** Hold added ad spend when a product runs out within this many days (lib/ad-holds.ts; default 14). */
  stockDays?: number;
  tacosTarget?: number; // fraction: above it, Rocco proposes no raises
  acosCeiling?: number; // fraction: no raise on anything running above it
  strategySetAt?: string;
}

export interface PendingItem {
  type: "apply" | "undo";
  codes: string[]; // proposal codes (apply) or change ids / codes (undo)
  brand: string;
  at: string;
  by: string; // masked phone of the teammate who approved by text
}

/** One email that landed in the team's report inbox (lib/inbox.ts). */
export interface InboxItem {
  at: string;
  from: string;
  subject: string;
  files: { name: string; kind?: string; headline?: string; error?: string }[];
  /** link_only: the email had only a sign-in link (Rocco never logs in); no_report: nothing to read. */
  note?: "link_only" | "no_report";
}

/** One connected Amazon account (DataDoe Seller or Vendor). The organisation is the workspace. */
export interface ConnectedAccount {
  id: string;
  name: string;
  country: string;
  connectedAt: string;
  ads?: boolean;
  /** SELLER (Seller Central) or VENDOR (Vendor Central), from DataDoe's accountType. Unset = SELLER. */
  accountType?: "SELLER" | "VENDOR";
  /** Per-client pause (lib/controls.ts): nothing is changed in this account while set. Logged. */
  pausedAt?: string;
  pausedBy?: string;
  /** Mode override for this account (lib/modes.ts). Unset = the organisation's mode. */
  mode?: import("../modes").AccountMode;
  /** Connected inside an agency organisation: Rocco never markets to this brand directly (lib/channel.ts). */
  viaAgency?: boolean;
}

export interface Workspace {
  id: string;
  createdAt: string;
  licenseKey?: string | null;
  licensed: boolean;
  /** Owner email came from Google sign-in (verified). Sign-in only ever opens verified teams (lib/signin.ts). */
  ownerVerified?: boolean;
  /** The owner's name from Google (change log: "approved by Sam"). */
  ownerName?: string;
  /** Teammates added by email (lib/team.ts). They sign in with Google and land on this Rocco. */
  members?: import("../team").Member[];
  /** Email typed on the Hire sheet: only prefills checkout, never decides who owns the team. */
  checkoutEmail?: string;
  /** Per-team safety limits (lib/security.ts): timestamps of recent uses. */
  limits?: Partial<Record<import("../security").LimitKey, string[]>>;
  /** Subscription (Dodo: $2,790/yr or $279/mo, no trial): paid period end, trial end, ids, last known status. */
  paidUntil?: string;
  trialEndsAt?: string;
  subscriptionId?: string;
  subStatus?: string;
  /** Closed by the owner ("Delete my Rocco", lib/account.ts); data erased by the admin within 30 days. */
  deletedAt?: string;
  deletedBy?: string;
  /** How this team feeds Rocco: Claude + Amazon's connectors (US), or Amazon's scheduled report emails (elsewhere). */
  mode?: "claude" | "reports";
  /** Report inbox (mode "reports"): last 20 emails and when the first real report arrived. */
  inbox?: InboxItem[];
  reportsAt?: string;
  /** Direct Amazon connection through DataDoe (lib/datadoe.ts): connected accounts + the open invite. */
  amazon?: {
    accounts: ConnectedAccount[];
    /** Daily totals per account (lib/daily.ts) for the dashboard's date-range numbers. */
    daily?: Record<string, import("../daily").Daily>;
    /** Profit per product (last 30 days) per account, from DataDoe's profit table (lib/profit.ts). */
    products?: Record<string, { at: string; items: import("../profit").ProductProfit[] }>;
    /** Ad group → advertised SKUs/ASINs per account, from Ads (raw), cached ~20h (lib/term-products.ts). */
    adGroups?: Record<string, { at: string; map: Record<string, string[]> }>;
    /** Instant first look per account (lib/first-look.ts), cached ~6h. */
    firstLook?: Record<string, import("../first-look").FirstLook>;
    /** Listing edits Rocco made, with the old values for undo (lib/listings.ts). */
    listingEdits?: import("../listings").ListingEdit[];
    /** Ad launches Rocco made for products with no ads (lib/launch.ts): campaign IDs for pause/undo, 14-day check. */
    launches?: { id: string; at: string; account: string; sku: string; asin: string; by: string; budget: number; keywords: string[]; campaignIds: string[]; status: "applied" | "failed" | "paused"; done: string[]; reason?: string; checkAt: string }[];
    /** Competitor-page campaigns Rocco made (lib/competitors.ts): campaign IDs for pause/undo, 14-day check. */
    competitorCampaigns?: import("../competitor-targets").CompRecord[];
    /** A+ drafts and submissions (lib/aplus.ts). */
    aplus?: import("../aplus").AplusRecord[];
    /** Images Rocco made with Higgsfield (lib/creative.ts). */
    creatives?: import("../creative").Creative[];
    /** Brand ads (Sponsored Brands video + product image ads, lib/sb-ads.ts). */
    brandAds?: import("../sb-ads").SbAd[];
    /** Invoice vault: supplier invoices and receipts Claude read, matched to ASINs (lib/invoices.ts). Files are private. */
    invoices?: import("../invoices").Invoice[];
    /** "Tell Rocco what to change" plans and results (lib/action-agent.ts). */
    actionPlans?: import("../action-agent").ActionPlan[];
    invite?: { id: string; url: string; expiresAt: string; account?: string; /** opened from an agency's client invite link (/i/<code>): the client returns to a neutral page */ client?: boolean };
    /** DataDoe recurring export ids per account and report kind (created on the first pull). */
    schedules?: Record<string, Record<string, string>>;
    /** Last daily pull: when, what came in, what failed (shown on the page while data loads). */
    lastSync?: { at: string; kinds: string[]; errors: string[] };
    /** Same, per connected account (id → last pull). */
    syncs?: Record<string, { at: string; kinds: string[]; errors: string[] }>;
    /** Ad depth (lib/ad-depth.ts): weekday / hour-of-day ACoS per account for the schedule card; source says which. */
    depth?: Record<string, { at: string; view: import("../rules/daypart").DaypartView }>;
    /** Pro tactics (lib/pro-tactics.ts), weekly per account: findings + which data is switched on. */
    pro?: Record<string, import("../pro-tactics").ProView>;
    /** Keyword watch run on demand ("Check my keywords now"); the newer of this and pro[acct].keywords is shown. */
    keywordWatch?: Record<string, { at: string; view: import("../rules/keyword-watch").KeywordWatch }>;
    /** AI shopping check per account per ASIN (lib/ai-ready.ts), re-checked after 30 days. */
    aiReady?: Record<string, Record<string, import("../ai-ready").AiReady>>;
    /** Product details AI reads (lib/ai-details.ts), per account per ASIN, re-checked after 30 days. */
    aiDetails?: Record<string, Record<string, import("../ai-details").DetailsCheck>>;
    /** Amazon's AI-readable fields per "country:productType" (product type definition, kept 30 days). */
    ptdFields?: Record<string, { at: string; fields: import("../ai-details").DetailField[] }>;
    /** Listing calendar (lib/listing-calendar.ts): this month's plan per account per SKU. */
    listingPlan?: Record<string, Record<string, import("../listing-calendar").ListingMonth>>;
    /** The seller's own events per account (launches, sales, a product's season), repeat yearly (lib/rules/listing-calendar.ts). */
    listingEvents?: Record<string, import("../rules/listing-calendar").OwnEvent[]>;
    /** Earlier months per "account:sku" (last 12): status and result. */
    listingPlanPast?: Record<string, import("../listing-calendar").ListingMonthPast[]>;
    /** Rocco Logs daily pull per account: when it ran, how far back Amazon's history was read, what failed. */
    logSync?: Record<string, {
      at: string; historyFrom?: string; history?: number; listings?: number; errors?: string[];
      /** Last read of the ~2-day feeds (ads settings history, promotions, branded content) and what they added. */
      extraAt?: string; settings?: number; promos?: number; branded?: number;
      /** Last weekly A+ read: live A+ document key per ASIN (compared week over week). */
      aplus?: import("../rules/log-feeds").AplusState; aplusChanges?: number;
    }>;
  };
  /** Midday budget alert sent today, per account id (YYYY-MM-DD; one message a day). */
  pacedOn?: Record<string, string>;
  /** Autonomy ladder (lib/autopilot.ts): approve every move (default) / inside guardrails / fully autonomous. */
  autonomy?: "approve" | "guardrails" | "auto";
  autonomySetAt?: string;
  /** Auto-approve rules per account (lib/controls.ts). Unset = derived from `autonomy` (old ladder). */
  /** the private link alone can't approve or change anything; people sign in (lib/roles.ts) */
  signInRequired?: boolean;
  autoRules?: import("../controls").AutoRule[];
  /** Pause / resume and rule changes, newest first (shown on the Log page). */
  controlLog?: { at: string; by: string; what: string; accountId?: string; account?: string }[];
  /** Opt-in: undo a bid/budget change in Amazon when its one-week check says it made things worse (lib/undo.ts). */
  autoUndo?: boolean;
  /** One-tap restock: ship-from address per Amazon account, and the plans Rocco created (lib/restock.ts). */
  shipFrom?: Record<string, import("../restock").ShipFrom>;
  restocks?: { id: string; account: string; at: string; by?: string; actionId: string; planId?: string; status: "created" | "pending" | "cancelled"; items: { sku: string; qty: number }[]; name: string }[];
  /** The account email (entered at Hire Rocco, prefilled at checkout). */
  ownerEmail?: string;
  brands: Record<string, BrandSettings>;
  /** What best describes the team (lib/modes.ts): picks the first screen and default jobs. Accounts can override. */
  accountMode?: import("../modes").AccountMode;
  accountModeSetAt?: string;
  /** 6-char code teammates text to link their phone ("link R7K2QX"). */
  linkCode?: string;
  /** Approvals/undos sent by text, waiting for the team's AI (with Amazon's connector) to apply. */
  pending?: PendingItem[];
  /** Workspace key, encrypted (lib/vault), so Rocco can text a linked phone its links. */
  tokenSealed?: string;
  /** What the team told Rocco about themselves on their first text. */
  about?: string;
  /** When the team first paid, and on which plan (lib/billing.ts): the dashboard compares savings to what Rocco cost. */
  hiredAt?: string;
  /** Extra Amazon account subscriptions (+$49/mo each, lib/accounts.ts). */
  extraAccounts?: import("../accounts").ExtraSlot[];
  /** Rocco Listings: extra listings on the calendar beyond the 3 in the plan ($2/listing/month each, lib/accounts.ts). */
  extraListings?: import("../accounts").ListingSlot[];
  /** The tactics library (lib/tactics.ts hasLibrary): one slot per Dodo subscription, open while paid. Never gives access to Rocco. */
  tactics?: import("../accounts").ExtraSlot[];
  /** Listing makeovers (lib/makeover.ts): products counted (account:sku), $19 payments bought (Dodo payment ids). */
  /** Paid extra brand videos (lib/sb-ads.ts): Dodo payment ids, one video each. */
  brandVideos?: { paid: string[] };
  makeovers?: { used: string[]; paid: string[]; log?: { key: string; at: string }[]; /** Listings whose A+ images were made free to preview (lib/makeover.ts FREE_PREVIEWS). */ previews?: string[] };
  /** Accounts the team removed (slot held 30 days; Praveen also removes them in DataDoe to stop row costs). */
  removedAccounts?: import("../accounts").RemovedAccount[];
  /** When the "You hired me" message went out (sent once, whichever confirms the payment first). */
  hiredNotifiedAt?: string;
  plan?: "annual" | "monthly";
  /** Which product the team pays for (lib/tier.ts): "full" = Hire Rocco, "reseller" = Rocco Reseller ($99/mo, $990/yr), "agency" = Rocco Agency (per account). Unset = full. */
  tier?: "full" | "reseller" | "agency" | "listings" | "logs";
  /** Rocco Agency (lib/tier.ts): Amazon accounts paid for (the Dodo checkout quantity). The team's account limit. */
  seats?: number;
  /** Rocco Agency subscriptions (lib/accounts.ts AgencySlot): the first plan plus any "add accounts" add-ons. */
  agencySubs?: import("../accounts").AgencySlot[];
  /** Rocco Agency: the agency's name, shown on each client's weekly report (Settings → Account). */
  agencyName?: string;
  /** Rocco Agency white-label (lib/agency/whitelabel.ts): shown on client portals, PDFs and emails instead of Rocco. */
  whiteLabel?: { name?: string; logoUrl?: string; color?: string };
  /** Client portal links per account: bump v to revoke every old link (lib/agency/links.ts). */
  portals?: Record<string, { v: number; createdAt: string; by: string }>;
  /** Weekly client report emails per account (lib/agency/report.ts): who gets it, which weekday (0 = Sunday). */
  clientReports?: Record<string, { to: string[]; day: number; lastSentAt?: string; by: string }>;
  /** Client invite links (connect a client's Amazon into this agency's Rocco); bump v to revoke. */
  clientInvite?: { v: number; createdAt: string; by: string };
  /** Changes Claude listed for the seller through the Rocco connector, waiting for their "yes" (lib/mcp/amazonTools.ts). One at a time, 15 minutes. */
  mcpConfirm?: { id: string; brand: string; codes: string[]; keys: Record<string, string>; at: string };
  /** The A+ page being made in Claude (lib/mcp/aplusTools.ts): the plan, the images made for it, the one-time publish id. */
  mcpAplus?: import("../mcp/aplusTools").AplusDraftMcp;
  /** Listing copy drafted in Claude, waiting for the seller's yes (lib/mcp/listingTools.ts). */
  mcpCopy?: import("../mcp/listingTools").ListingCopyMcp;
  /** Listing calendar in Claude: the month draft listing_month_prepare showed (one-time confirm id, 30 min). */
  mcpMonth?: import("../mcp/calendarTools").ListingMonthMcp;
  /** Share-for-review links: product copy + images + team comments (lib/review.ts). */
  reviews?: import("../review").Review[];
  /** Launch kits for products not on Amazon yet: 90-day plan, before-you-ship checklist, picked copy (lib/launch-kit.ts). */
  launchKits?: import("../launch-kit").LaunchKit[];
  /** Changes a proposer put forward, waiting for an approver (lib/roles.ts). */
  proposed?: { code: string; brand: string; runId: string; by: string; at: string }[];
  /** Arbitrage / wholesale features (lib/reseller.ts): min/max prices per SKU, FBA stock snapshot, last Buy Box check. */
  reseller?: import("../reseller").ResellerState;
  /** Account health, vendor and brand defense data per account, cached a day (lib/extra-data.ts). */
  extra?: Record<string, import("../extra-data").ExtraState>;
  /** Partner code that sent this team (lib/partners.ts): first partner wins, set before the first payment, sent to Dodo as metadata.partner. */
  partner?: string;
  /**
   * Free read-only audit (lib/free-audit.ts): started (once per team), how many DataDoe pulls it used (the first + a
   * retry only after a failed one), when Amazon got connected and when the first jobs were shown. Read-only: nothing
   * writes for an audit team. Paying keeps the same team, connection and data.
   * tier "reseller": started from /reseller ("See my account free first"): Today shows reseller jobs, no ad jobs, and
   * the hire sheet offers Rocco Reseller (lib/tier.ts tierOf). Paying sets ws.tier, which wins.
   */
  audit?: { startedAt: string; pulls: number; lastPullAt?: string; connectedAt?: string; readyAt?: string; tier?: "reseller" | "listings" | "logs"; /** the plan picked before connecting (pricing/reseller/agency): the first approval opens that checkout */ plan?: import("../payments").CheckoutPlan; seats?: number };
  /** Free access granted by the founder for testing (/api/admin/tester). Never counted as a hire. */
  comp?: string;
  /** Fixes the team skipped on the dashboard (lib/memory.ts): Rocco learns what this account doesn't want. */
  skips?: Skip[];
  /** Claude's senior-manager pass over today's fixes, per brand (lib/manager.ts). */
  manager?: Record<string, ManagerView>;
  /** How Rocco nudges the team after payment (dashboard card): cadence, channel, and whether fixes can be approved by text. */
  reminders?: { cadence: "daily" | "weekly" | "off"; weekday?: number; channel?: "imessage" | "whatsapp" | "slack"; approveByText: boolean; style?: "nudge" | "top3" | "approve"; setAt: string };
  /** The batch the last morning text offered ("Reply 1 to approve"), per team: one account's codes (lib/datadoe-sync.ts). */
  textOffer?: { brand: string; codes: string[]; at: string };
  /** First time the team saw today's work on the dashboard (approve-by-text unlocks after this). */
  seenJobsAt?: string;
  /** First time the Today page showed at least one job (PostHog first_job_shown is sent once, then this is set). */
  firstJobShownAt?: string;
  /** "Tidy your campaigns" per Amazon account: the last scan's plan and the last applied change (for Undo). */
  tidy?: Record<string, { plan?: import("../rules/tidy").TidyPlan; done?: import("../tidy-apply").TidyDone }>;
  /** "Before Rocco": Amazon's change history read once per account at connect (lib/history.ts). */
  history?: Record<string, import("../history").HistoryImport>;
  /** When each paywall moment was last shown (lib/paywall), so Rocco never nags. */
  nudges?: Record<string, string>;
  /** Rocco in the team's Slack (lib/slack). Bot token is sealed. */
  slack?: import("../slack").SlackLink;
  /** Claude bridge (lib/notify): when the team's AI first used Rocco, first data, last day numbers were pushed, which AI they use. */
  connectedAt?: string;
  firstDataAt?: string;
  lastPushDay?: string;
  ai?: "claude" | "chatgpt" | "claude_code";
}

/** A teammate's phone linked to a workspace (Text Rocco). */
export interface Phone {
  phone: string; // E.164-ish, digits with leading +
  workspaceId: string;
  optedOut: boolean;
  createdAt: string;
  lastSeenAt?: string;
  /** "intro": Rocco asked who they are and is waiting for the answer. */
  stage?: "intro";
}

export interface Snapshot {
  id: string;
  workspaceId: string;
  brand: string;
  kind: string;
  createdAt: string;
  headline: string;
  stats: Record<string, number | string>;
  /** Search-term memory (top spenders + converters) and top findings, for diffs, listing gaps and client reports. */
  extra?: { terms?: TermLite[]; findings?: Finding[]; /** kind "listings": the daily listing snapshot (Rocco Logs, lib/rules/log-diff.ts) */ listings?: import("../rules/log-diff").ListingSnap };
}

export interface Run {
  id: string;
  workspaceId: string;
  brand: string;
  kind: string;
  createdAt: string;
  proposals: Proposal[];
}

export type ActionStatus = "applied" | "worked" | "no_effect" | "worse" | "not_enough_data" | "reverted";

export interface ActionResult {
  checkedAt: string;
  status: Exclude<ActionStatus, "applied" | "reverted">;
  summary: string;
  after?: Metrics;
  savedEstimate?: number;
  /** measured = real before/after with sales holding; estimated = spend avoided at the old daily rate (lib/savings.ts). */
  basis?: "measured" | "estimated";
}

export interface Action {
  id: string;
  workspaceId: string;
  brand: string;
  runId: string;
  code: string;
  proposal: Proposal;
  appliedAt: string;
  followUpAt: string;
  status: ActionStatus;
  note?: string;
  result?: ActionResult;
  /** DataDoe sellerOrVendorId of the Amazon account (brand is its display name). Set since Dec 7, 2026. */
  accountId?: string;
  /** Who proposed it ("Rocco" for the daily jobs, or a teammate) and who approved it (person or auto-approve rule). */
  proposedBy?: string;
  approvedBy?: string;
  /** Auto-approve rule that approved it (lib/controls.ts), if any. */
  ruleId?: string;
}

/**
 * Agent Policy stop (lib/amazon/stops.ts): halts all Amazon access (reads and writes) for one Amazon account, one
 * organisation (workspace) or everyone. Used if Amazon asks us to stop. Every stop and lift is kept (never deleted).
 */
export interface AmazonStop {
  id: string;
  scope: "all" | "org" | "account";
  /** workspace id (org) or DataDoe sellerOrVendorId (account); "*" for all. */
  target: string;
  reason: string;
  requestedBy: string;
  createdAt: string;
  liftedAt?: string;
  liftedBy?: string;
}

/**
 * One live Amazon write, recorded by the gateway (lib/amazon/gateway.ts) whatever feature made it: what changed, the
 * old and new values, who proposed and who approved (person or auto-approve rule), and when it gets measured.
 */
export interface WriteLog {
  id: string;
  workspaceId: string;
  accountId: string;
  type: string;
  at: string;
  items: number;
  /** The payload sent (new values). Trimmed to ~8 KB. */
  next: unknown;
  /** What it replaced, when the caller knew it (bids, budgets, prices, listing fields). */
  previous?: unknown;
  approval: import("../amazon/guard").Approval;
  proposedBy?: string;
  ok: boolean;
  actionId?: string;
  error?: string;
  /** When the result gets checked (7 days on). */
  measureAt: string;
  /** Change-log entry this write belongs to (proposal-based jobs), if any. */
  code?: string;
}

export interface Store {
  readonly persistent: boolean;
  createWorkspace(tokenHash: string): Promise<Workspace>;
  getWorkspace(tokenHash: string): Promise<Workspace | null>;
  saveWorkspace(ws: Workspace): Promise<void>;
  getWorkspaceById(id: string): Promise<Workspace | null>;
  findWorkspaceByLinkCode(code: string): Promise<Workspace | null>;
  /** Teams whose account email is this (Google sign-in), newest first. */
  findWorkspacesByOwner(email: string): Promise<Workspace[]>;
  /** Teams this email was added to as a member (lib/team.ts). */
  findWorkspacesByMember(email: string): Promise<Workspace[]>;
  /** Give a team a new private link (the old one stops working). */
  rotateToken(id: string, newTokenHash: string): Promise<void>;
  getPhone(phone: string): Promise<Phone | null>;
  savePhone(p: Phone): Promise<void>;
  listPhones(opts?: { workspaceId?: string; optedIn?: boolean }): Promise<Phone[]>;
  /** Teams with Amazon connected directly (DataDoe), for the daily pull. */
  listAmazonWorkspaces(): Promise<Workspace[]>;
  /** Teams with a Google-signed-in owner, newest first (admin sign-ups list). */
  listOwnedWorkspaces(limit?: number): Promise<Workspace[]>;
  addSnapshot(s: Snapshot): Promise<void>;
  listSnapshots(workspaceId: string, opts?: { brand?: string; kind?: string; limit?: number }): Promise<Snapshot[]>; // newest first
  /** Latest snapshot stats of this kind from OTHER workspaces (last 60 days), for anonymized benchmarks. */
  peerStats(kind: string, excludeWorkspaceId: string): Promise<Record<string, number | string>[]>;
  addRun(r: Run): Promise<void>;
  getRun(workspaceId: string, runId?: string, brand?: string): Promise<Run | null>; // latest when no id
  listRuns(workspaceId: string, opts?: { limit?: number }): Promise<Run[]>; // newest first
  addActions(a: Action[]): Promise<void>;
  listActions(workspaceId: string, opts?: { brand?: string; status?: ActionStatus[]; limit?: number }): Promise<Action[]>; // newest first
  saveAction(a: Action): Promise<void>;
  /** Agent Policy stops: every stop ever made (active ones have no liftedAt), newest first. */
  listStops(): Promise<AmazonStop[]>;
  saveStop(s: AmazonStop): Promise<void>;
  /** Gateway write log (one row per live Amazon write). */
  addWrite(w: WriteLog): Promise<void>;
  listWrites(workspaceId: string, opts?: { accountId?: string; since?: string; limit?: number }): Promise<WriteLog[]>; // newest first
  /** Rocco Logs (lib/change-log.ts): observed + reported changes. "ignore" keeps an existing entry; "merge" updates it. */
  saveLogEntries(entries: LogEntry[], mode?: "ignore" | "merge"): Promise<void>;
  listLogEntries(workspaceId: string, opts?: { accountId?: string; since?: string; until?: string; limit?: number }): Promise<LogEntry[]>; // newest first
}

/** A fix the team skipped (newest first, capped at 200). */
/** Why a fix was skipped (asked in one tap). Teaches Rocco this team's style (lib/memory.ts). */
export type SkipReason = "done" | "strategy" | "risky" | "numbers" | "later";
export interface Skip { code: string; kind: import("../rules/types").ProposalKind; target: string; value: number; at: string; reason?: SkipReason; note?: string; /** account (brand) it was skipped in; older skips have none */ brand?: string }

/** Today's plan from Claude: a one-line brief and 3-5 picks (groups of existing fix codes) with a why-now line. */
export interface ManagerView {
  at: string;
  /** Sorted open codes this view was made from; a new set of fixes means a fresh view. */
  basis: string;
  brief: string | null;
  picks: { codes: string[]; title: string; why: string }[];
}
