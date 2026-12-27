import { describe, expect, it } from 'vitest';
import { generateScenario, mulberry32 } from '../shared/mapgen';
import { Game } from '../server/game';
import { rollVerlauf } from '../server/verlauf';
import { zeitFaktor, mehrfachmeldung, ungenauerOrt } from '../server/lebendig';
import type { CallState, IncidentState, UnitState } from '../shared/types';

const quiet = () => {
  const scn = generateScenario({ seed: 4711, towns: 8 });
  scn.settings.callsPerHour = 0;
  scn.settings.bmaPerHour = 0;
  return scn;
};
const run = (game: Game, ms: number, until?: () => boolean) => {
  for (let t = 0; t < ms; t += 1000) {
    game.tick(1000);
    if (until?.()) return;
  }
};
type Truth = {
  pos: { x: number; y: number };
  address: string;
  stichwort: string;
  needs: Record<string, number>;
  patients: unknown[];
  workDone?: boolean;
  verlauf?: { keinTransport?: boolean };
  facts?: { nachname: string };
};
type Internals = {
  callTruth: Map<string, Truth>;
  incTruth: Map<string, Truth>;
  anfahrtEreignis(u: UnitState, inc: IncidentState, art: 'halt' | 'defekt'): void;
  unfallUnterwegs(u: UnitState): IncidentState | undefined;
  folgeeinsatzPlanen(inc: IncidentState, truth: Truth, sicher: boolean, nach: number): void;
};
const intern = (g: Game) => g as unknown as Internals;
const callerText = (c: CallState) => c.transcript.filter((t) => t.from === 'caller').map((t) => t.text).join('\n');

function setup(seed = 4) {
  const game = new Game(quiet(), { seed });
  const p = game.addPlayer('D', 'dispatcher');
  game.handle(p.id, { a: 'start' });
  return { game, p };
}

function anlegen(game: Game, pId: string, call: CallState, note = '') {
  game.handle(pId, { a: 'answerCall', callId: call.id });
  const t = intern(game).callTruth.get(call.id)!;
  game.handle(pId, { a: 'createIncident', callId: call.id, stichwort: t.stichwort, address: t.address, x: t.pos.x, y: t.pos.y, note, patients: 1 });
  return game.incidents[game.incidents.length - 1];
}

describe('Eigenheiten der Anrufer', () => {
  it('ein Kind ruft für den Papa oder Opa an', () => {
    const { game, p } = setup();
    const call = game.spawnCall('rd_cpr', { eigenheit: 'kind' })!;
    game.handle(p.id, { a: 'answerCall', callId: call.id });
    run(game, 3000);
    expect(callerText(call)).toMatch(/\(Kinderstimme\) Hallo\? Mein (Papa|Opa) ist umgefallen/);
  });

  it('schwerhörige Anrufer verstehen eine Frage manchmal erst beim zweiten Mal', () => {
    let nachgefragt = false;
    for (let seed = 1; seed <= 15 && !nachgefragt; seed++) {
      const { game, p } = setup(seed);
      const call = game.spawnCall('rd_chest', { eigenheit: 'schwerhoerig' })!;
      game.handle(p.id, { a: 'answerCall', callId: call.id });
      run(game, 3000);
      game.handle(p.id, { a: 'ask', callId: call.id, question: 'was' });
      run(game, 4000);
      if (/Wie bitte|Hörgerät|Hä\?/.test(callerText(call))) {
        nachgefragt = true;
        // Die Frage zählt noch nicht als gestellt; beim zweiten Mal kommt die Antwort ohne "hab ich doch schon gesagt"
        expect(call.asked).not.toContain('was');
        for (let i = 0; i < 8 && !call.asked.includes('was'); i++) {
          game.handle(p.id, { a: 'ask', callId: call.id, question: 'was' });
          run(game, 4000);
        }
        expect(call.asked).toContain('was');
        expect(callerText(call)).not.toMatch(/hab ich doch schon gesagt/);
      }
    }
    expect(nachgefragt).toBe(true);
  });

  it('zufällige Notrufe haben ab und zu eine Eigenheit', () => {
    const game = new Game(quiet(), { seed: 11 });
    const p = game.addPlayer('D', 'dispatcher');
    game.handle(p.id, { a: 'start' });
    const arten = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const c = game.spawnCall();
      const e = c && (intern(game).callTruth.get(c.id) as unknown as { eigenheit?: string }).eigenheit;
      if (e) arten.add(e);
    }
    expect(arten.size).toBeGreaterThanOrEqual(3);
  });
});

describe('Zugang zur Wohnung', () => {
  it('Hund: der Anrufer erwähnt ihn, ohne Hinweis im Einsatz suchen die Kräfte länger', () => {
    const { game, p } = setup();
    const call = game.spawnCall('rd_chest', { zugang: 'hund' })!;
    game.handle(p.id, { a: 'answerCall', callId: call.id });
    game.handle(p.id, { a: 'ask', callId: call.id, question: 'zugang' });
    run(game, 4000);
    expect(callerText(call)).toMatch(/großen Hund/);
    const t = intern(game).callTruth.get(call.id)!;
    game.handle(p.id, { a: 'createIncident', callId: call.id, stichwort: t.stichwort, address: t.address, x: t.pos.x, y: t.pos.y, note: '', patients: 1 });
    const inc = game.incidents[0];
    game.handle(p.id, { a: 'alarm', incidentId: inc.id, unitIds: game.proposal(inc.id).map((x) => x.unitId) });
    run(game, 40 * 60_000, () => !!inc.lage);
    expect(inc.log.some((l) => /Hund in der Wohnung/.test(l.text))).toBe(true);
  });

  it('Hund: steht der Hinweis im Meldebild, gibt es Punkte und keine Suche', () => {
    const { game, p } = setup();
    const call = game.spawnCall('rd_chest', { zugang: 'hund' })!;
    const inc = anlegen(game, p.id, call, 'Achtung Hund in der Wohnung');
    game.handle(p.id, { a: 'alarm', incidentId: inc.id, unitIds: game.proposal(inc.id).map((x) => x.unitId) });
    run(game, 40 * 60_000, () => !!inc.lage);
    expect(inc.log.some((l) => /Hund in der Wohnung, wir kommen nicht hinein/.test(l.text))).toBe(false);
    expect(game.score.events.some((e) => /Hinweis zum Zugang/.test(e.text))).toBe(true);
  });

  it('verschlossene Tür: Feuerwehr zur Türöffnung wird gebraucht', () => {
    const { game } = setup();
    const call = game.spawnCall('rd_chest', { zugang: 'tuerZu' })!;
    const t = intern(game).callTruth.get(call.id)!;
    expect(Object.keys(t.needs).some((k) => ['HLF', 'LF', 'TSF', 'MLF'].includes(k))).toBe(true);
  });
});

describe('Mehrfachmeldungen', () => {
  it('weitere Anrufer melden denselben Brand, ein Einsatz genügt', () => {
    const { game, p } = setup();
    const first = game.spawnCall('b_wohnung', { mehrfach: true })!;
    const inc = anlegen(game, p.id, first);
    game.handle(p.id, { a: 'endCall', callId: first.id });
    run(game, 6 * 60_000);
    const weitere = game.calls.filter((c) => c !== first && c.kind === '112');
    expect(weitere.length).toBeGreaterThanOrEqual(1);
    const dup = weitere[0];
    expect(intern(game).callTruth.get(dup.id)!.address).toBe(inc.address);
    if (dup.state === 'ringing') {
      game.handle(p.id, { a: 'answerCall', callId: dup.id });
      run(game, 3000);
      game.handle(p.id, { a: 'endCall', callId: dup.id });
      expect(game.score.events.some((e) => /Weitere Meldung zur bekannten Lage/.test(e.text))).toBe(true);
    }
  });

  it('weitere Anrufer nennen den Ort ungenauer, Mehrfachmeldung nur bei passenden Lagen', () => {
    expect(ungenauerOrt(() => 0.1, 'Hauptstraße 12, Musterdorf', 'x')).toMatch(/Hauptstraße/);
    expect(ungenauerOrt(() => 0.1, 'B 19 bei Musterdorf', 'gesprochen')).toBe('gesprochen');
    expect(mehrfachmeldung(() => 0, { id: 'rd_chest', stichwort: 'RD 2', where: 'wohnung' })).toBeUndefined();
    expect(mehrfachmeldung(() => 0, { id: 'bma', stichwort: 'B BMA', where: 'objekt' })).toBeUndefined();
    expect(mehrfachmeldung(() => 0, { id: 'thl_vu_leicht', stichwort: 'THL 2', where: 'strasse' })?.length).toBeGreaterThan(0);
  });
});

describe('Ereignisse auf der Anfahrt', () => {
  const unterwegs = (seed = 4) => {
    const { game, p } = setup(seed);
    const call = game.spawnCall('rd_fall')!;
    const inc = anlegen(game, p.id, call);
    const rtw = game.proposal(inc.id).find((x) => game.units.find((u) => u.id === x.unitId)?.type === 'RTW')!.unitId;
    game.handle(p.id, { a: 'alarm', incidentId: inc.id, unitIds: [rtw] });
    const u = game.units.find((x) => x.id === rtw)!;
    run(game, 5 * 60_000, () => u.task === 'toScene');
    return { game, p, inc, u };
  };

  it('Defekt: Fahrzeug fällt aus, meldet sich mit Status 0 und kommt nach der Reparatur zurück', () => {
    const { game, inc, u } = unterwegs();
    intern(game).anfahrtEreignis(u, inc, 'defekt');
    run(game, 70_000);
    expect(inc.unitIds).not.toContain(u.id);
    expect(u.baseStatus).toBe(6);
    expect(u.speak?.text).toMatch(/Defekt|Reifenschaden/);
    expect(game.proposal(inc.id).some((x) => x.unitId === u.id)).toBe(false);
    run(game, 55 * 60_000);
    expect(u.task === 'returning' || u.task === 'station').toBe(true);
    expect(u.baseStatus).not.toBe(6);
  });

  it('Bahnübergang oder Stau: Fahrzeug steht kurz und meldet die Verzögerung', () => {
    const { game, inc, u } = unterwegs();
    intern(game).anfahrtEreignis(u, inc, 'halt');
    run(game, 55_000);
    expect(inc.log.some((l) => /Verzögerung etwa \d Minuten/.test(l.text))).toBe(true);
    const pos = { x: u.x, y: u.y };
    run(game, 20_000);
    if (u.task === 'toScene') expect({ x: u.x, y: u.y }).toEqual(pos);
  });

  it('auf der Rückfahrt stößt die Besatzung auf einen Unfall und legt selbst einen Einsatz an', () => {
    const { game, p, inc, u } = unterwegs();
    run(game, 20 * 60_000, () => u.task === 'onScene');
    game.handle(p.id, { a: 'releaseUnit', unitId: u.id });
    run(game, 15_000);
    expect(u.task).toBe('returning');
    const neu = intern(game).unfallUnterwegs(u)!;
    expect(neu).toBeTruthy();
    expect(neu).not.toBe(inc);
    expect(neu.firstArrival).toBeDefined();
    expect(u.incidentId).toBe(neu.id);
    expect(u.task).toBe('onScene');
    run(game, 5 * 60_000, () => !!neu.lage);
    expect(neu.lage).toBeTruthy();
  });
});

describe('Uhrzeit und Wochentag', () => {
  it('Disko nachts am Wochenende, Schule und Kita nur werktags tagsüber, Stau im Berufsverkehr', () => {
    expect(zeitFaktor('rd_disko', 1, 6)).toBeGreaterThan(zeitFaktor('rd_disko', 12, 3) * 20);
    expect(zeitFaktor('rd_schule', 10, 0)).toBe(0);
    expect(zeitFaktor('rd_kita', 10, 2)).toBeGreaterThan(1);
    expect(zeitFaktor('thl_vu_stau', 7, 2)).toBeGreaterThan(zeitFaktor('thl_vu_stau', 23, 2) * 10);
    expect(zeitFaktor('rd_chest', 3, 0)).toBe(1);
  });

  it('kennt den Wochentag der Spielzeit', () => {
    const game = new Game(quiet(), { seed: 1, startDate: new Date(2026, 11, 26) }); // Samstag
    expect(game.wochentag()).toBe(6);
  });
});

describe('Stammanrufer und Folgeeinsätze', () => {
  it('Frau Pfister ruft mit derselben Nummer von derselben Adresse wieder an, das System kennt den Anschluss', () => {
    const { game, p } = setup();
    const a = game.stammAnruf('pfister', 'stamm_pfister_sturz')!;
    run(game, 60 * 60_000);
    const b = game.stammAnruf('pfister', 'stamm_pfister_schwindel')!;
    expect(b.phone).toBe(a.phone);
    expect(intern(game).callTruth.get(b.id)!.address).toBe(intern(game).callTruth.get(a.id)!.address);
    game.handle(p.id, { a: 'answerCall', callId: b.id });
    run(game, 3000);
    expect(b.transcript.some((t) => t.from === 'system' && /Anschluss bekannt: 2\. Anruf/.test(t.text))).toBe(true);
    expect(callerText(b)).toMatch(/Pfister/);
  });

  it('Glutnest: nach einem Brand ruft jemand von derselben Adresse wieder an', () => {
    const { game, p } = setup();
    const call = game.spawnCall('b_wohnung')!;
    const inc = anlegen(game, p.id, call);
    const t = intern(game).incTruth.get(inc.id)!;
    t.workDone = true;
    const vorher = game.calls.length;
    intern(game).folgeeinsatzPlanen(inc, t, true, 1);
    run(game, 70_000);
    const neu = game.calls.slice(vorher).find((c) => c.kind === '112')!;
    expect(neu).toBeTruthy();
    const nt = intern(game).callTruth.get(neu.id)!;
    expect(nt.address).toBe(inc.address);
    expect(nt.stichwort).toBe('B 1');
  });
});

describe('Überraschungen vor Ort im Rettungsdienst', () => {
  it('Betrunkene werden öfter aggressiv, dann ist die Polizei nötig', () => {
    let aggressiv = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const v = rollVerlauf(
        { tplId: 'rd_hilflos', stichwort: 'RD 1', where: 'strasse', lage: 'x', needs: { RTW: 1 }, patients: 1 },
        mulberry32(seed),
        () => true,
      );
      if (v.polizei) {
        aggressiv++;
        expect(v.lage).toMatch(/aggressiv.*Polizei erforderlich/);
      }
    }
    expect(aggressiv).toBeGreaterThan(5);
  });

  it('zweiter Patient, Patient weg und Rettungshubschrauber kommen vor', () => {
    const texte = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      for (const [tplId, where, sw] of [
        ['rd_bauch', 'wohnung', 'RD 1'],
        ['rd_kollaps', 'strasse', 'RD 1'],
        ['sz_motorrad', 'ausserorts', 'RD 2'],
      ] as const) {
        const v = rollVerlauf({ tplId, stichwort: sw, where, lage: 'x', needs: { RTW: 1, NEF: 1 }, patients: 1 }, mulberry32(seed), () => true);
        if (/zweiter Patient/.test(v.lage)) texte.add('zweiter');
        if (/nicht mehr vor Ort/.test(v.lage)) texte.add('weg');
        if (v.needs.RTH) texte.add('rth');
      }
    }
    expect([...texte].sort()).toEqual(['rth', 'weg', 'zweiter']);
  });
});
