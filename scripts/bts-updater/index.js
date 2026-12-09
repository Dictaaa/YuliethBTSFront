import { mkdir, writeFile } from 'node:fs/promises';
import { SOURCES } from './sources.js';
import { readFeed } from './rss-reader.js';
import { isBtsRelated, isBtsTitle, categoryOf, membersOf } from './classifier.js';
import { extractEventDate, extractLooseDate } from './date-extractor.js';
import { cleanDescription, cleanTitle, isValid, loadJson, makeId, merge } from './validator.js';

const OUT = 'src/assets/data/bts';
// Fechas AAAA-MM-DD en hora de Colombia (en UTC, lo publicado de noche quedaría con fecha de mañana)
const ymd = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const today = ymd(new Date());
const incoming = [];
const report = [];

for (const src of SOURCES) {
  try {
    const items = await readFeed(src.url);
    let kept = 0;
    for (const it of items) {
      const text = `${it.title} ${it.description}`;
      // A los medios se les exige el filtro de BTS + K-pop. BANGTANTV es solo de BTS;
      // HYBE LABELS publica a todos sus grupos, así que ahí se exige BTS o un miembro en el título.
      if (!src.official && !isBtsRelated(text)) continue;
      if (src.official && !src.btsOnly && !isBtsTitle(it.title)) continue;

      const category = categoryOf(text);
      const publishedAt = isNaN(new Date(it.date)) ? today : ymd(new Date(it.date));
      const source = it.origin || src.name;
      const title = cleanTitle(it.title, it.origin);
      const item = {
        title,
        description: cleanDescription(it.description, title),
        category: src.official && category === 'news' ? 'video' : category,
        relatedMembers: membersOf(text),
        publishedAt,
        eventDate: category === 'concert' ? (extractEventDate(text) ?? extractLooseDate(text)) : null,
        status: src.official ? 'official' : 'reported',
        source,
        sourceUrl: it.link,
        lastVerified: today,
      };
      item.id = makeId(item);
      if (isValid(item)) { incoming.push(item); kept++; }
    }
    report.push(`${src.name}: ${items.length} leídos, ${kept} relevantes`);
  } catch (e) {
    report.push(`${src.name}: ERROR ${e.message}`); // una fuente caída no detiene a las demás
  }
}

await mkdir(OUT, { recursive: true });

// Noticias, lanzamientos y videos (historial acumulado)
const news = merge(await loadJson(`${OUT}/news.json`), incoming);
await writeFile(`${OUT}/news.json`, JSON.stringify(news.list, null, 2));

// Candidatos a evento: NO se publican solos, tú los verificas y los pasas a events.json
const candidates = incoming.filter((i) => i.category === 'concert' && i.eventDate);
const oldPending = (await loadJson(`${OUT}/events-pending.json`)).filter((e) => e.eventDate >= today);
const pending = merge(oldPending, candidates.map((c) => ({ ...c, status: 'unconfirmed' })), 100);
await writeFile(`${OUT}/events-pending.json`, JSON.stringify(pending.list, null, 2));

await writeFile(`${OUT}/metadata.json`, JSON.stringify({ lastRun: new Date().toISOString(), report }, null, 2));

console.log(report.join('\n'));
console.log(`Nuevas: ${news.added} · Candidatos a evento nuevos: ${pending.added}`);