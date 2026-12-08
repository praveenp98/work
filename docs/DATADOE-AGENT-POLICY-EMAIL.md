# Email to DataDoe: Amazon Agent Policy questions (draft, Dec 7, 2026)

Status: **draft in Praveen's Gmail, not sent.** To: contact@datadoe.com. Praveen reviews and sends.

---

**Subject:** Amazon Agent Policy (BSA Section 19): agent identification, stop, disconnect

Hi DataDoe team,

I run Rocco (rocco.works), a self-serve AI Amazon manager built on your API. Each seller connects through your invitation link. Rocco reads their data through exports and makes approved changes through write Actions (bids, budgets, negatives, prices, listings).

Amazon's Agent Policy (Business Solutions Agreement, Section 19, in force since 4 March 2026) asks automated agents to identify themselves, to stop when Amazon asks, and not to use Amazon data to train models. I want Rocco to follow it fully. That depends on a few things on your side:

1. **Identifying Rocco as an automated agent.** How should Rocco tell Amazon that a request comes from an automated system? Is there a header or Action field you pass on to SP-API and the Ads API (for example a User-Agent or an application name)? Or do your apps already identify themselves as an agent application to Amazon? From today Rocco sends `User-Agent: Rocco/1.0 (automated agent; +https://rocco.works/agent)` and `x-rocco-agent: automated; rocco.works` on every call. Does that reach Amazon, or should we use something else?

2. **Stopping access within one minute.** If Amazon asks us to stop, Rocco can stop its own calls at once and delete its recurring exports (`DELETE /exports/schedules/{id}`). Your own daily fetch (2 am seller-local, plus the ad refetches) keeps reading Amazon. Is there an API to pause or suspend one Seller or Vendor connection, or the whole Organization, without losing the connection? If not, can you add one? If neither, what's the fastest way to reach you for an urgent stop?

3. **Disconnect by API.** When a seller clicks "Disconnect" in Rocco, we'd like to revoke the Amazon authorization and delete their data with one API call. Is there an endpoint for removing a Seller or Vendor? How long do you keep their rows and files after removal?

4. **Training.** Can you confirm in writing that DataDoe doesn't use our sellers' Amazon data to train or fine-tune AI models, including the data behind the DataDoe AI features?

5. **Vendor Central.** For vendors, should the invitation use `tenantType: "VENDOR"`? Your `amazon_remittance_items` table shows deductions without reason codes, disputes or PO numbers. Do you plan to add chargeback reason codes and dispute status (Vendor Central chargebacks / EDI 812), or is that out of reach through the SP-API?

6. **Write Actions in Amazon's logs.** When a write Action runs, which application does Amazon record as making the change: yours, or the seller's own? We show sellers a change log with who approved each change. We'd like to tell them accurately what they'll see in Seller Central and the Ads console.

A short answer to each is enough. Point 1 is the most urgent: we want to confirm it this week.

Thanks,
Praveen
Rocco · rocco.works
