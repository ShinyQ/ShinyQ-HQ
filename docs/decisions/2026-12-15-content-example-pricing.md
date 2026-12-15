# Content: Example pricing

- Date: 2026-12-15

The owner wants visitors to see how freelance AI engineering work is priced. A Classic page `/{locale}/pricing` ("Example Pricing", footer and About links, no 3D room) leads with the method (hours from a feature breakdown x one hourly rate + 10% contingency, 30/40/30 milestone payments, a 30-day warranty), then five example offerings from the owner's private financial model with "from" build and monthly running prices. Rates are set per currency, not converted: from 30 USD an hour and from 300.000 IDR an hour, behind a USD / IDR switch (English shows USD first, Indonesian IDR). This is the one exception to the public-repo money rule: amounts are stored only as numbers in `content/pricing.json` and computed at build time, the negotiated and list rates stay private, and prices never reach other pages, share cards or Ask.
