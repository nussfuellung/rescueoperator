import { describe, expect, it } from 'vitest';
import { generateScenario } from '../shared/mapgen';
import { Game } from '../server/game';
import { vorerkrankungFuer, type CallerRole } from '../server/callgen';

const quiet = () => {
  const scn = generateScenario({ seed: 4711, towns: 8 });
  scn.settings.callsPerHour = 0;
  scn.settings.bmaPerHour = 0;
  return scn;
};
const run = (game: Game, ms: number) => {
  for (let t = 0; t < ms; t += 1000) game.tick(1000);
};

/** Alle Antworten, aus denen für dieses Alter und diesen Anrufer gewürfelt wird */
const pool = (alter: number, role: CallerRole) => {
  let out: string[] = [];
  vorerkrankungFuer(alter, role, (a) => ((out = a as string[]), a[0]));
  return out;
};

const ALTERSKRANKHEIT = /blutdruck|marcumar|blutverdünn|copd|sauerstoff|demenz|herz|stent|vorhofflimmern|zucker|diabetes|parkinson|eliquis|prostata/i;

describe('Vorerkrankungen passend zum Alter', () => {
  it('nennt bei Kindern und Jugendlichen keine typischen Alterskrankheiten', () => {
    for (const role of ['selbst', 'angehoerig', 'personal'] as const)
      for (const alter of [1, 4, 9, 13, 17, 25])
        for (const s of pool(alter, role)) expect(s, `${role} ${alter}`).not.toMatch(ALTERSKRANKHEIT);
  });

  it('lässt Passanten und Polizei die Vorerkrankungen nicht wissen', () => {
    expect(vorerkrankungFuer(80, 'passant', (a) => a[0])).toBeUndefined();
    expect(vorerkrankungFuer(30, 'polizei', (a) => a[0])).toBeUndefined();
  });

  it('antwortet beim Kleinkind kindgerecht und bei der zweiten Frage gleich', () => {
    for (const [id, seed] of [['rd_child', 1], ['rd_kind_fieber', 2], ['rd_schule', 3], ['vl_kind', 4], ['rd_breath', 5]] as const) {
      const game = new Game(quiet(), { seed });
      const ct = game.addPlayer('CT', 'calltaker');
      game.handle(ct.id, { a: 'start' });
      const call = game.spawnCall(id)!;
      expect(call, id).toBeTruthy();
      game.handle(ct.id, { a: 'answerCall', callId: call.id });
      run(game, 3000);
      const antworten: string[] = [];
      for (let i = 0; i < 2; i++) {
        const vorher = call.transcript.length;
        game.handle(ct.id, { a: 'ask', callId: call.id, question: 'vorerkrankung' });
        run(game, 4000);
        const neu = call.transcript.slice(vorher).filter((l) => l.from === 'caller');
        antworten.push(neu.map((l) => l.text).join(' ').replace(/^(\(\S+\) )?(Das hab ich doch schon gesagt!|Wie gesagt:|Nochmal:) /, ''));
      }
      expect(antworten[0], id).not.toMatch(ALTERSKRANKHEIT);
      expect(antworten[0], id).not.toBe('');
      // Der Anrufer hängt manchmal von sich aus die Adresse an; verglichen wird der erste Satz
      const ersterSatz = antworten[0].replace(/^\(\S+\) /, '').split(/(?<=[.!?]) /)[0];
      expect(antworten[1], id).toContain(ersterSatz);
    }
  });
});
