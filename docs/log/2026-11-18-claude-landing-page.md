# 2026-11-18 · Claude · Landing page redesign

Owner request: the home page looks bad; research professional home pages and build one.

Applied from the research: one outcome-led headline, one main action, proof close to the action,
repeated calls to action, payment options with a risk reducer (refund policy), and a short FAQ.

## What changed

- `frontend/src/themes/sama/components/Hero.tsx`: new headline and copy, free-lesson main action,
  search, trust points, lesson illustration with floating cards.
- `frontend/src/components/site/HomeShowcase.tsx`: subjects, feature grid, three steps, payment
  methods, FAQ, final call to action.

## Decisions

- No platform statistics on the home page: the owner moved them to the dashboards earlier.
- No testimonials or student numbers: there are no real ones yet.
- Card payment is only listed when Paymob is configured.
