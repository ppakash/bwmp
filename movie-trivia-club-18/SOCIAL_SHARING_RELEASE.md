# Social sharing release

## Admit More
- The landing-page ticket opens a compact choice with both X and WhatsApp.
- X opens a prefilled invitation post with the public game URL.
- WhatsApp opens a prefilled chat invitation; the sender chooses one or multiple recipients.
- Both options work on desktop and mobile through their web destinations / app handoffs.
- Set `NEXT_PUBLIC_SITE_URL` to the production HTTPS origin at deployment so shared links use the public site rather than a local development host.

## Share your result
- A branded PNG is generated from nine unique images selected from the existing 27-image cinema wall.
- The central translucent panel foregrounds the score and Movie Trivia Club identity.
- Download Result Card is available on desktop and mobile.
- Mobile: the primary Share Your Result action uses the native share sheet and includes the image file where supported. Dedicated WhatsApp, Instagram Story and X actions remain available.
- Desktop: Share on X downloads the branded PNG and opens a prefilled X composer. The user must attach the downloaded PNG manually because X's standard web intent endpoint does not accept local file attachments. Download Result Card remains available separately.
- WhatsApp direct web links cannot attach local image files. Where native file sharing is supported, the WhatsApp action invokes the device share sheet with the PNG; otherwise it downloads the PNG and opens WhatsApp for manual attachment.
- Instagram Story sharing downloads the card and opens Instagram. Add the game URL using Instagram's Link Sticker; text printed into an image is not clickable.
- The card does not print localhost during local development. Production card/link URL is driven by `NEXT_PUBLIC_SITE_URL`.

## Device verification
- Desktop Chrome: X compose, manual PNG attachment, download, Admit More X and WhatsApp Web.
- iPhone Safari: native share sheet with image, WhatsApp / Instagram handoff and download.
- Android Chrome: native share sheet with image, WhatsApp / Instagram handoff and download.
