// Copies each Freely Given Books Bible chapter's content hash into the app, so a re-recorded
// chapter gets a new link (?v=) and no phone keeps playing its saved copy of the old one.
// Run by audiobooks/bible_add.py in books-freelygiv-ing ; with --upload it also commits and pushes the result.
import { readFileSync, writeFileSync } from "node:fs";

const from = new URL("../../books-freelygiv-ing/data/src/books/berean-standard-bible/audio.json", import.meta.url);
const to = new URL("../apps/web/src/lib/bible/audioHashes.json", import.meta.url);

const { chapters } = JSON.parse(readFileSync(from, "utf8"));
// { psa: ["dc0b1a", ...] }, one per chapter in order. Six characters are plenty, and every Bible page loads this.
const hashes = {};
for (const { file, hash } of chapters) {
  const [, book, chapter] = file.match(/^(\w+)-(\d+)\.mp3$/);
  (hashes[book] ??= [])[Number(chapter) - 1] = hash.slice(0, 6);
}
writeFileSync(to, JSON.stringify(hashes, null, 1) + "\n");
console.log(`audio hashes: ${chapters.length} chapters`);
