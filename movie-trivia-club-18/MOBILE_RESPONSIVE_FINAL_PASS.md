# Mobile Responsive Final Pass

## Scope
This pass hardens the portrait mobile experience while preserving the desktop layout and gameplay rules.

## Changes
- Tracks the mobile visual viewport so viewport changes caused by browser chrome and the on-screen keyboard can be reflected in layout positioning.
- Scrolls the answer field into view on focus and sets a mobile-friendly search keyboard hint.
- Keeps long plot copy in a bounded, independently scrollable question panel so the answer area remains reachable.
- Makes the answer panel sticky, visually distinct, touch-friendly and independently scrollable on mobile.
- Keeps the timer visible within the sticky answer panel.
- Limits the mobile leaderboard to a compact bottom sheet rather than a near-full-screen takeover; its rank list scrolls independently.
- Prevents background page scrolling while the mobile leaderboard is open and supports Escape to close it.
- Retains existing category, results, sharing, countdown, authentication, scoring and leaderboard data logic.
- All new layout rules are inside mobile breakpoints. No desktop layout CSS was changed.

## Important verification
This source update was not fully validated with ESLint, TypeScript or a production build in the authoring environment because dependency installation did not complete. Run the project checks before deploying:
- `npm ci`
- `npm run lint`
- `npx tsc --noEmit`
- `npm run build`

Then verify on Android Chrome and iPhone Safari in portrait, including keyboard-open autocomplete, long plot, timer expiry, leaderboard open/close, guest results and authenticated results.
