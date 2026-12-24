---
slug: placement-split-cheap-base
buyer: brand
job: "Ad waste"
free: true
evidence: example
result: "A worked example goes from 41% to 22% ACoS in two weeks"
source: "Daniks, placements guide"
url: https://daniks.ai/blog/amazon-ppc-placements
checked: 2026-12-24
published: true
---
# Bid low everywhere, then pay up only where it sells
One campaign ACoS hides three different ones. Top of search, rest of search and product pages each convert at their own rate, but one bid pays for all three. Adjustments can only raise a Sponsored Products bid, so the way to pay less in a bad spot is to drop the base bid and add the money back where it works.
## Use it when
- One placement has at least double the ACoS of another
- Each placement you judge has about 100 clicks in the last 30 days
## Skip it when
- The campaign has only a few clicks. The split will be noise
- You run "up and down" bidding and won't change it. It can double the raised bid again
## Steps
1. Pull the placement report for the last 30 days and write down clicks, orders and ACoS for each placement.
2. Set the base bid to what the worst placement can afford: current bid x (target ACoS / that placement's ACoS).
3. For each better placement, work out the bid you want there, then set the adjustment to (wanted bid / new base bid) - 1.
4. Make about a quarter of the move first, not all of it.
5. Wait two weeks, then read the report again and make the next move.
## The maths
- Old bid $1.00. New base bid $0.25
- You want $2.00 at top of search: 2.00 / 0.25 - 1 = +700%
- You want $1.00 on product pages: 1.00 / 0.25 - 1 = +300%
- Rest of search now pays $0.25. The highest adjustment Amazon allows is +900%
## Watch
- Total orders, not only ACoS. If orders fall by more than the waste you cut, raise the base bid a step
- Off-Amazon placements ignore these adjustments. They follow the base bid
## Prompt
Pull my Sponsored Products placement report for the last 30 days. For every campaign with at least 100 clicks in each placement, show clicks, orders, conversion rate, cost per click and ACoS by placement. Where one placement's ACoS is at least double another's, work out a lower base bid (current bid x target ACoS / worst placement ACoS) and the placement adjustments that give the good placements the bid they deserve, capped at 900%. Show the first step as 25% of the full move. My target ACoS is [X]%. Show me the table and change nothing until I approve each campaign.
