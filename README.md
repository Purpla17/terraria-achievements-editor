# Terraria Achievement Manager

A static, client-side tool for `achievements-steam.dat`: edit achievements, move the file to another
Steam account, or recover the SteamID64 it belongs to. There is no backend. The production build
sets a Content Security Policy with `connect-src 'none'`, so the page cannot send data anywhere.

## Important: Steam must match the file

Steam checks `achievements-steam.dat` against the achievements on your Steam account. Achievements
appear unlocked everywhere only when the two match. To fully transfer your achievements, you must
also manually unlock every achievement from your .dat file on Steam using
[Steam Achievement Manager (SAM)](https://github.com/gibbed/SteamAchievementManager). Steam must be
running and signed in. This project is not affiliated with SAM or its developer.

## Development

The app is for desktop computers. Phones and tablets get a screen asking them to use a desktop
instead ([`src/lib/device.ts`](src/lib/device.ts)).

```
npm install
npm run dev       # local development
npm test          # Vitest
npm run build     # static site in dist/
npm run preview   # serve the production build
```

## File format

| Layer | Detail |
| --- | --- |
| Encryption | AES-128-CBC, PKCS#7 padding |
| Key and IV | The same 16 bytes: SteamID64 as a little-endian u64, written twice |
| Payload | **BSON** (binary JSON), as written by the game |

The decrypted payload is not JSON text: it starts with a 4-byte BSON length, not `{`. This was
checked against a real save. UTF-8 JSON payloads are also accepted, and a file is always exported in
the format it was loaded in. The BSON codec records whether each number was an `int32` or a
`double`, so exporting an unedited save reproduces it byte for byte.

The document shape is:

```
{ ACHIEVEMENT_KEY: { Conditions: { CONDITION_KEY: { Completed: bool, Value?: number } } } }
```

## Achievement data

Made for **Terraria 1.4.5.8** (desktop/Steam), the latest version as of October 1, 2026. All 137 of
its achievements are included.

The editor's **Load Blank File** button opens `src/assets/blank-achievements.dat`: everything locked,
encrypted with SteamID64 `00000000000000000`. It is exported for the SteamID64 the visitor enters.
That file is published with the site, so only ever replace it with another blank one;
`tests/blank.test.ts` fails if it contains any progress.

| What | Where |
| --- | --- |
| Order, condition keys, counter maximums | [`src/lib/catalog.ts`](src/lib/catalog.ts) |
| Titles, in-game descriptions, version | `src/lib/wiki-data.json` (generated) |
| Readable condition names | [`src/lib/condition-labels.ts`](src/lib/condition-labels.ts) |
| Icons | `public/achievements/<KEY>.png` |

**To change an image,** replace `public/achievements/<KEY>.png` (shown at 64 × 64). An achievement
without a file shows `placeholder.svg` from the same folder.

**To update from the wiki,** run `node scripts/import-wiki.mjs`. It rewrites `wiki-data.json` and
downloads only missing icons, so replaced images are kept (`--force` overwrites them). A new
achievement also needs a row in `catalog.ts` and condition labels; `npm test` checks for gaps.
Achievements a save contains but the catalog lacks are still listed.

Counter maximums for coins (1 gold = 10,000 copper) and distance (26.2 miles = 69,168 tiles ×
16 pixels) are unit conversions that have not been checked against the game's code.

## Credits and licensing

Achievement names, descriptions and icons come from the
[Official Terraria Wiki](https://terraria.wiki.gg/wiki/Achievements); item, NPC and tile IDs were
checked there too. Wiki text is licensed
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), which requires attribution and
does not allow commercial use. Terraria's game text and art are © Re-Logic. Keep the site free of ads
and charges.

## SteamID64 recovery

Checks every SteamID64 from `76561197960265728` to `76561202255233023` (account IDs 0 to 2³² − 1),
in ascending order.

1. A synchronous T-table AES-128 decrypts only the first block in a pool of up to 8 Web Workers. A
   candidate passes if it looks like a BSON header (a length matching the file size, then an embedded
   document) or like the start of JSON text.
2. Candidates are confirmed by decrypting the whole file with Web Crypto and parsing it.

Use it only on your own save files.

## Hosting

Asset URLs are relative, so the build works at a domain root or under a sub-path. Web Crypto needs
HTTPS (or `localhost`).

- **GitHub Pages:** set *Settings → Pages → Source* to **GitHub Actions**; the included workflow
  tests, builds and deploys on every push to `main`.
- **Cloudflare Pages:** build command `npm run build`, output directory `dist`.

`.gitignore` excludes `*.dat` so a real save is not committed by accident.

---

Unofficial fan-made tool, not affiliated with Re-Logic or Valve.
