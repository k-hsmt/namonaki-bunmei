// Issue #40 D5-3c-2 (P4): associationsE1 as it was before the per-call index (the build of 13cd5c1, src/story/association-e1.ts),
// kept on the test side as the reference the indexed derivation is compared with. Production never imports it.
import { episodesAt } from '../../dist/story/episodes.js';
export const E1_GROUPING_YEARS = 25;
export const E1_SITE_NAMES = Object.freeze(['川辺', '丘陵', '入り江']);
const SITE_PREFIX = Object.freeze({ river: 0, hill: 1, coast: 2 });
const PUBLIC_SPACE = /^public-(river-bank|hill-side|coast-inlet)-/, PUBLIC_SITES = ['river-bank', 'hill-side', 'coast-inlet'];
const SITE = '(川辺|丘陵|入り江)';
const SHORTAGE = new RegExp(`^${SITE}の食糧不足が続く$`), MIGRATION = new RegExp(`^${SITE}へ住まいを移す人々$`), MIGRATION_FROM = new RegExp(`^${SITE}から、`);
const SCALE = new RegExp(`^${SITE}が(.+)と呼ばれるようになる$`);
const districtOf = (r) => {
    let m;
    if ((m = SHORTAGE.exec(r.title)))
        return E1_SITE_NAMES.indexOf(m[1]);
    if (MIGRATION.test(r.title)) {
        m = MIGRATION_FROM.exec(r.body);
        return m ? E1_SITE_NAMES.indexOf(m[1]) : null;
    }
    if (r.buildingId && /^(housing|building)-/.test(r.kind ?? '')) {
        const p = SITE_PREFIX[r.buildingId.split('-')[0]];
        return p === undefined ? null : p;
    }
    if (r.publicSpaceId && /^public-space-/.test(r.kind ?? '')) {
        m = PUBLIC_SPACE.exec(r.publicSpaceId);
        return m ? PUBLIC_SITES.indexOf(m[1]) : null;
    }
    if ((m = SCALE.exec(r.title)))
        return E1_SITE_NAMES.indexOf(m[1]);
    return null;
};
const kindOf = (r) => MIGRATION.test(r.title) ? 'migration' : /^housing-/.test(r.kind ?? '') ? 'housing' : /^building-/.test(r.kind ?? '') ? 'building' : /^public-space-/.test(r.kind ?? '') ? 'public-space' :
    r.tag === '選択' ? 'choice' : SCALE.test(r.title) ? 'scale' : 'other';
const view = (r, cites) => {
    const m = MIGRATION.exec(r.title);
    return Object.freeze({ id: r.id, year: r.year, kind: kindOf(r), title: r.title, recordKind: r.kind ?? null, district: districtOf(r),
        ...(m ? { destination: E1_SITE_NAMES.indexOf(m[1]) } : {}), ...(cites ? { cites: Object.freeze([...cites]) } : {}), relatedIds: Object.freeze([...(r.relatedIds ?? [])]) });
};
/** A change of a district that the later course lists (housing, buildings, scale). */
const isChange = (k) => k === 'housing' || k === 'building' || k === 'public-space' || k === 'scale';
/** A shortage record of E1 (「<地区>の食糧不足が続く」): the one definition shared by the derivation and the UI's entry. */
export function isE1ShortageRecord(r) { return SHORTAGE.test(r.title); }
/**
 * How a record of year ≤ Y takes part in E1 at Y, without deriving E1 (D5-2b-2, §33.3): 'shortage' when it is a shortage
 * record, 'citing' when its relatedIds name a shortage record of year ≤ Y, null otherwise. The same as the derivation:
 * every shortage record of year ≤ Y belongs to a series, and a citing record is a record of year ≤ Y naming one.
 * `record(id)` looks a record up by its id (undefined when there is none).
 */
export function e1RoleOf(r, Y, record) {
    if (r.year > Y)
        return null;
    if (isE1ShortageRecord(r))
        return 'shortage';
    return (r.relatedIds ?? []).some(id => { const q = record(id); return q !== undefined && q.year <= Y && isE1ShortageRecord(q); }) ? 'citing' : null;
}
/** E1 at year Y: reads only the records (and episode transitions) of year ≤ Y. Pure; never throws on a short history. */
export function associationsE1Before(s, Y, G = E1_GROUPING_YEARS) {
    if (!Number.isSafeInteger(Y) || Y < 0)
        throw new RangeError('E1: the observed year');
    const recs = s.history.filter(r => r.year <= Y);
    const shortages = recs.filter(isE1ShortageRecord), shortageIds = new Set(shortages.map(r => r.id));
    // series per district
    const groups = [];
    for (const d of [0, 1, 2]) {
        let cur = null;
        for (const r of shortages) {
            if (districtOf(r) !== d)
                continue;
            if (cur && r.year - cur[cur.length - 1].year <= G)
                cur.push(r);
            else {
                cur = [r];
                groups.push({ district: d, list: cur });
            }
        }
    }
    groups.sort((a, b) => a.list[0].year - b.list[0].year || a.district - b.district);
    const through = s.episodes ? Math.min(Y, s.episodes.committedThrough) : null;
    const episodes = through === null ? [] : episodesAt(s, through);
    const citesShortage = (r) => (r.relatedIds ?? []).some(id => shortageIds.has(id));
    const unclassified = new Set();
    for (const r of recs)
        if (citesShortage(r) && kindOf(r) !== 'choice' && districtOf(r) === null)
            unclassified.add(r.id);
    const series = groups.map(({ district, list }) => {
        const ids = new Set(list.map(r => r.id)), first = list[0].year, last = list[list.length - 1].year;
        const next = groups.find(g => g.district === district && g.list[0].year > last)?.list[0].year ?? null;
        const laterUntil = next === null ? Y : next - 1;
        const citing = recs.filter(r => !ids.has(r.id) && (r.relatedIds ?? []).some(id => ids.has(id))).map(r => view(r, (r.relatedIds ?? []).filter(id => ids.has(id))));
        const citingCounts = { migration: 0, housing: 0, building: 0, 'public-space': 0, choice: 0, scale: 0, other: 0 };
        for (const id of new Set(citing.map(r => r.id)))
            citingCounts[citing.find(r => r.id === id).kind]++;
        const uncited = (from, to, ok) => recs.filter(r => r.year >= from && r.year <= to && !shortageIds.has(r.id) && !citesShortage(r) && districtOf(r) === district && ok(kindOf(r))).map(r => view(r));
        const uncitedSamePeriod = uncited(first, last, k => k === 'migration' || isChange(k));
        const laterUncited = uncited(last + 1, laterUntil, isChange);
        const links = [];
        for (const e of episodes) {
            const cited = new Set();
            for (const t of e.transitions)
                for (const x of t.evidence)
                    if (x.type === 'record' && ids.has(x.id))
                        cited.add(x.id);
            if (cited.size)
                links.push(Object.freeze({ episodeId: e.id, kind: e.kind, status: e.status, citedShortages: Object.freeze([...cited].sort()), transitions: Object.freeze(e.transitions.map(t => Object.freeze({ id: t.id, year: t.year, kind: t.kind }))) }));
        }
        const inEp = new Set(links.flatMap(l => l.citedShortages));
        return Object.freeze({ id: list[0].id, district, first, last, shortages: Object.freeze(list.map(r => Object.freeze({ id: r.id, year: r.year }))), citing: Object.freeze(citing),
            citingCounts: Object.freeze(citingCounts), uncitedSamePeriod: Object.freeze(uncitedSamePeriod), laterUncited: Object.freeze(laterUncited), laterUntil,
            yearsSinceLast: Y - last, nextSeriesFirst: next, open: next === null && Y - last <= G, episodes: Object.freeze(links), shortagesInEpisodes: [...ids].filter(id => inEp.has(id)).length });
    });
    return Object.freeze({ year: Y, grouping: G, series: Object.freeze(series), unclassified: Object.freeze([...unclassified].sort()) });
}
