# Cinema wall assets

The current 3×3 wall uses 18 original, locally bundled SVG illustrations in `public/cinema-wall/`. They are cinematic mood cues (train, moonlit cyclist, rose, cricket ground, palace, etc.), not movie stills, posters, character likenesses, or reproductions of protected film artwork. They are included in the repository, so the wall works without third-party image requests.

The app randomly selects nine distinct assets on each page load. Use **Shuffle wall** to preview another set without reloading. The wall appears on the entry screen only; gameplay remains visually focused.

## About real photographs

This update intentionally does not bundle images scraped from Google Images, Pinterest, film sites, or unverified image aggregators. Search visibility is not a reuse license, and a movie frame remains protected even when used without a title.

For a future photo expansion, use the Openverse API as a discovery API (not bulk scraping). Its terms prohibit scraping its catalogue, and Openverse cautions that license metadata may be inaccurate. Verify every work's original source and license before downloading or bundling it. Prefer CC0/public-domain or CC BY assets; assess attribution and modification requirements individually. Do not use NC assets if the site may be monetized, and do not crop/alter ND assets.

Useful references:
- Openverse API: https://api.openverse.org/v1/
- Openverse API terms: https://docs.openverse.org/terms_of_service.html
- Openverse license verification warning: https://docs.openverse.org/api/reference/made_with_ov.html
- Wikimedia Commons reuse guidance: https://commons.wikimedia.org/wiki/Commons:First_steps/Reuse/en

`data/cinema-wall-assets.json` is the asset manifest. If replacing or adding assets, add each file and its source/license/creator/attribution record there.
