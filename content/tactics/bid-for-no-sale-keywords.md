---
slug: bid-for-no-sale-keywords
buyer: brand
job: "Bids"
free: false
evidence: practice
result: "10 clicks, no order, $20 product: the bid should be $0.60"
source: "AdLabs, PPC audit guide"
url: https://adlabs.app/guides/amazon-ppc-audit-guide/
checked: 2026-12-24
published: true
---
# The right bid for a keyword that hasn't sold yet
Most bid formulas need sales. A keyword with clicks and no order breaks them, so people guess or pause it. This one pretends the next click will be the sale, and bids what that would be worth.
## Use it when
- A keyword has spent more than one sale is worth to you and has no orders
- You want to lower a bid, not lose the keyword
## Skip it when
- The keyword is clearly wrong for the product. Pause it
- It has fewer than 5 clicks. The formula gives silly high bids
## Steps
1. List keywords with zero orders and spend above price x target ACoS.
2. New bid = (price / clicks) x target ACoS.
3. For keywords with orders, use sales per click x target ACoS.
4. Only raise a bid when ACoS is at or under 80% of target. Between 80% and 100%, leave it.
5. Run it weekly. With no sale, each new click brings the bid down by itself.
## The maths
- $20 product, 10 clicks, no order, 30% target: 20 / 10 x 30% = $0.60
- Ten more clicks and still nothing: 20 / 20 x 30% = $0.30
- The keyword fades out slowly instead of being cut on a bad week
## Watch
- Use your average order value, not the list price, if people buy more than one
## Prompt
List my Sponsored Products keywords from the last 60 days in two groups. Group 1: zero orders and spend above average order value x target ACoS; new bid = (average order value / clicks) x target ACoS. Group 2: keywords with orders; new bid = (ad sales / clicks) x target ACoS, raising only when ACoS is at or below 80% of target. My target ACoS is [X]%. Limit any single change to 20%. Show old bid, new bid and reason. Change nothing until I approve.
