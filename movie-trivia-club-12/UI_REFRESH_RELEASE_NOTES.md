# UI Refresh — release notes

## Visual system

- Replaced the original cream/black/red/green static look with a vintage Indian cinema screen-print direction.
- New interface palette: cinema teal, vermilion, marigold, parchment and ink.
- Typography: Righteous display, Space Grotesk interface/body, Press Start 2P micro-labels.
- The 27 locally bundled illustrations form a full-viewport animated 3×3 cinema wall.
- Three independent rows move continuously from left to right at staggered speeds; each row loops its nine-image sequence seamlessly.
- The stationary game interface floats above the wall in a warm parchment panel at approximately 95.5% opacity.
- Reduced-motion preferences disable the wall animation.

## Gameplay retained

- Guest and Google sign-in entry paths remain available.
- Solo / Badly Worded Plots remains playable; Fan Battles remains Coming Soon.
- Category selection, 10-question rounds, 15-second timer, strict title-prefix autocomplete, canonical movie selection, unique movie per round, and answer breakdown remain unchanged.
- Supabase question-bank and movie search API integrations remain unchanged.

## Google OAuth callback

The browser client now disables automatic URL detection because the dedicated callback page explicitly calls `exchangeCodeForSession`. This prevents automatic callback processing and the page's explicit PKCE exchange from racing each other. Complete Google sign-in in the same browser profile that started it; the PKCE verifier is browser-local.

## Local assets

All 27 images are in `public/cinema-wall/` and are referenced by `data/cinema-wall-assets.json`. No runtime image service or external image URL is required.
