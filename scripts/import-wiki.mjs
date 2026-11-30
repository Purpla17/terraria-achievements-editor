/**
 * Imports achievement titles, in-game descriptions and icons from the Official
 * Terraria Wiki. Conditions and notes are deliberately not imported.
 *
 *   node scripts/import-wiki.mjs           keeps icons that already exist
 *   node scripts/import-wiki.mjs --force   re-downloads every icon
 *
 * Wiki text: CC BY-NC-SA 4.0. Game text and art: © Re-Logic.
 */
import { access, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const WIKI = 'https://terraria.wiki.gg';
const DATA_FILE = fileURLToPath(new URL('../src/lib/wiki-data.json', import.meta.url));
const IMAGE_DIR = fileURLToPath(new URL('../public/achievements/', import.meta.url));
const HEADERS = { 'User-Agent': 'achievement-data-import/1.0', Accept: 'text/html,image/png' };
const force = process.argv.includes('--force');

async function get(path) {
  const response = await fetch(new URL(path, WIKI), { headers: HEADERS });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${path}`);
  return response;
}

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const textOf = (html) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&(\w+);/g, (match, name) => NAMED_ENTITIES[name] ?? match)
    .replace(/\s+/g, ' ')
    .trim();

const matchKey = (title) => title.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Title -> internal name, from the table on the wiki's Chat page. */
function parseInternalNames(html) {
  const names = new Map();
  for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => textOf(m[1]));
    if (cells.length !== 2 || !/^[A-Z][A-Z0-9_]+$/.test(cells[1])) continue;
    const id = matchKey(cells[0]);
    if (names.has(id) && names.get(id) !== cells[1]) throw new Error(`Two internal names for "${cells[0]}".`);
    names.set(id, cells[1]);
  }
  return names;
}

/** One entry per achievement row, tagged with the version heading above it. */
function parseAchievements(html) {
  const entries = [];
  let version = '';
  const token =
    /introduced in (\d+(?:\.\d+)+)|<div class="achievement">[\s\S]*?<img\b[^>]*?\ssrc="([^"]+)"[^>]*>[\s\S]*?<b>([\s\S]*?)<\/b>[\s\S]*?<i>([\s\S]*?)<\/i>/g;
  for (const [, heading, image, title, description] of html.matchAll(token)) {
    if (heading) {
      version = heading;
      continue;
    }
    entries.push({
      title: textOf(title),
      description: textOf(description).replace(/^[“"]|[”"]$/g, ''),
      version,
      image: textOf(image),
    });
  }
  return entries;
}

const exists = (path) => access(path).then(() => true, () => false);

const entries = parseAchievements(await (await get('/wiki/Achievements')).text());
const internalNames = parseInternalNames(await (await get('/wiki/Chat')).text());

const records = entries.map((entry) => {
  const key = internalNames.get(matchKey(entry.title));
  if (!key) throw new Error(`No internal name for "${entry.title}".`);
  if (!entry.description || !entry.version) throw new Error(`Incomplete entry for "${entry.title}".`);
  return { key, ...entry };
});
if (records.length === 0) throw new Error('No achievements found: the wiki page layout may have changed.');
if (new Set(records.map((r) => r.key)).size !== records.length) throw new Error('Duplicate internal names.');

const data = records.map(({ key, title, description, version }) => ({ key, title, description, version }));
await writeFile(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Wrote ${data.length} achievements to src/lib/wiki-data.json`);

await mkdir(IMAGE_DIR, { recursive: true });
let saved = 0;
let kept = 0;
let bytes = 0;
for (const { key, image } of records) {
  const target = `${IMAGE_DIR}${key}.png`;
  if (!force && (await exists(target))) {
    kept++;
    continue;
  }
  const url = new URL(image, WIKI);
  if (url.origin !== WIKI) throw new Error(`Unexpected image host: ${url.origin}`);
  const content = new Uint8Array(await (await get(url)).arrayBuffer());
  const isPng = content[0] === 0x89 && content[1] === 0x50 && content[2] === 0x4e && content[3] === 0x47;
  if (!isPng || content.length > 200_000) throw new Error(`Unexpected image data for ${key}.`);
  await writeFile(target, content);
  saved++;
  bytes += content.length;
}
console.log(`Icons: ${saved} downloaded (${Math.round(bytes / 1024)} KB), ${kept} already present`);
