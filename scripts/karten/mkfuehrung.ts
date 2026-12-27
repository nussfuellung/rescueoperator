// Ergänzt ELRD, OrgL, LNA, UG SanEL und UG Rett in einer Leitstelle, ohne die übrigen Wachen anzufassen.
// Aufruf: npx tsx scripts/karten/mkfuehrung.ts assets/ils-wuerzburg.json.gz scripts/karten/wue-lstsim-rd.txt scripts/karten/wue-fuehrung.txt
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { applyFuehrung } from '../../shared/lstsim';
import { ensureFuehrung } from '../../shared/catalog';
import { validateScenario } from '../../shared/mapgen';

const [file, ...lists] = process.argv.slice(2);
const scn = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
ensureFuehrung(scn);
for (const list of lists) console.log(applyFuehrung(scn, readFileSync(list, 'utf8')).notes.join('\n'));
const problems = validateScenario(scn);
if (problems.length) console.log('Prüfung:', problems.slice(0, 10));
writeFileSync(file, gzipSync(JSON.stringify(scn), { level: 9 }));
