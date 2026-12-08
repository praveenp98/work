---
slug: is-rocco-amazon-compliant
question: "Is Rocco allowed by Amazon?"
buyer: all
topic: "Trust"
updated: 2026-12-08
author: Veen
must_be_true: "Every sentence matches what DataDoe confirmed on Dec 8 (Amazon sees DataDoe's app, not Rocco; no pause API); lawyer review"
waiting_for: "Lawyer review of the wording, and a decision from Praveen on whether answering this question honestly (Amazon sees DataDoe's app, not Rocco) helps or hurts"
published: false
source: docs/OBJECTIONS.md
---

# Is Rocco allowed by Amazon?

Rocco never logs in to Seller Central and never scrapes it. Every read and change goes through DataDoe, an Amazon-approved developer that reports it has completed Amazon's SP-API Data Protection Policy assessment. DataDoe calls Amazon with its own registered application, under the authorization you give it on Amazon's own sign-in page.

## Details

Nothing changes in your account until you approve it, or until a rule you set matches. Every change is logged and most can be undone in one tap.

Rocco's stop switch blocks every request Rocco makes for one account, one team or everyone within a minute, and it is logged. DataDoe's own data fetch for an account stops when you disconnect it.

Neither Rocco nor DataDoe trains AI models on your Amazon data. DataDoe puts that in writing in its Terms, Privacy Policy and Data Processing Agreement.

## FAQ

### What is Amazon's Agent Policy?

Rules in the Business Solutions Agreement (Section 19, from March 4, 2026) for AI agents: identify as automated, follow the policy, stop when asked, and don't use Amazon data to build AI models.

### Which name does Amazon see?

DataDoe's application, the one you authorize on Amazon's sign-in page. Amazon does not see the name Rocco.

### Can I take access back?

Yes. Disconnect the account in Rocco, which also disconnects it at DataDoe. Then remove DataDoe in Seller Central (or Vendor Central) under Settings → User Permissions → Manage Your Apps, and in Amazon Ads under Settings → Manage API access.
