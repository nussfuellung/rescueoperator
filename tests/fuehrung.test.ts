import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Game } from '../server/game';
import { DEFAULT_STICHWORTE, DEFAULT_VEHICLE_TYPES, ensureFuehrung } from '../shared/catalog';
import { computeProposal } from '../shared/dispatch';
import { RoadGraph } from '../shared/geo';
import { fuehrungsTyp } from '../shared/lstsim';
import type { CallState, IncidentState, Scenario, UnitState } from '../shared/types';

const wuerzburg = () => {
  const scn = JSON.parse(gunzipSync(readFileSync('assets/ils-wuerzburg.json.gz')).toString()) as Scenario;
  scn.settings.callsPerHour = 0;
  scn.settings.bmaPerHour = 0;
  return scn;
};

type Intern = { callTruth: Map<string, { pos: { x: number; y: number }; needs: Record<string, number> }> };

/** Notruf annehmen, Einsatz mit Stichwort anlegen und den AAO-Vorschlag alarmieren */
function einsatz(game: Game, tpl: string, stichwort: string) {
  const p = game.addPlayer('D', 'dispatcher');
  game.handle(p.id, { a: 'start' });
  const call = game.spawnCall(tpl)!;
  game.handle(p.id, { a: 'answerCall', callId: call.id });
  const truth = (game as unknown as Intern).callTruth.get(call.id)!;
  game.handle(p.id, { a: 'createIncident', callId: call.id, stichwort, address: 'x', x: truth.pos.x, y: truth.pos.y, note: '', patients: 3 });
  game.handle(p.id, { a: 'endCall', callId: call.id });
  const inc = game.incidents.at(-1) as IncidentState;
  return { p, inc, truth };
}

/** Spielzeit laufen lassen, Sprechwünsche beantworten und alle Funksprüche der Fahrzeuge sammeln */
function laufen(game: Game, p: { id: string }, ms: number, bis?: () => boolean) {
  const texte: { cs: string; text: string }[] = [];
  for (let t = 0; t < ms && !bis?.(); t += 1000) {
    game.tick(1000);
    for (const u of game.units as UnitState[])
      if (u.speak && !u.speak.answered) {
        texte.push({ cs: u.callsign, text: u.speak.text });
        game.handle(p.id, { a: 'speakPermit', unitId: u.id });
      }
    for (const c of game.calls as CallState[]) if (c.kind === 'rtw' && c.state === 'ringing') game.handle(p.id, { a: 'answerCall', callId: c.id });
  }
  return texte;
}

describe('Führung im Rettungsdienst: Einheiten', () => {
  it('Würzburg hat ELRD, OrgL, LNA, UG SanEL und UG Rett, ELRD kommt ab RD 3 in die AAO', () => {
    const scn = wuerzburg();
    new Game(scn, { seed: 1 });
    const alle = scn.stations.flatMap((s) => s.vehicles.map((v) => ({ ...v, wache: s.name })));
    const cs = (c: string) => alle.find((v) => v.callsign === c);
    expect(cs('Akkon Würzburg 10/1')?.type).toBe('ELRD');
    expect(cs('Rotkreuz Kitzingen 10/2')?.type).toBe('ELRD');
    expect(cs('Kater Würzburg 6/51')?.type).toBe('ORGL');
    expect(cs('Kater Main-Spessart 76/8')?.type).toBe('LNA');
    expect(cs('Kater Main-Spessart 14/1')).toMatchObject({ type: 'UGSANEL', wache: 'Bereitschaft Marktheidenfeld' });
    expect(cs('Rotkreuz Main-Spessart 42/71/70')).toMatchObject({ type: 'UGRETT', wache: 'Rettungswache Lohr' });
    expect(cs('Rotkreuz Main-Spessart 41/71/70')).toMatchObject({ type: 'UGRETT', wache: 'Bereitschaft Karlstadt' });
    // Der Regel-RTW mit derselben Endung bleibt ein RTW
    expect(cs('Rotkreuz Kitzingen 71/70')?.type).toBe('RTW');
    expect(scn.stichworte.find((s) => s.code === 'RD 3')?.aao.ELRD).toBe(1);
    expect(scn.stichworte.find((s) => s.code === 'RD 2')?.aao.ELRD).toBeUndefined();
    expect(scn.stichworte.find((s) => s.code === 'RD MANV 10 – 15')?.aao).toMatchObject({ ELRD: 1, ORGL: 1, LNA: 1, UGSANEL: 1, UGRETT: 1 });
  });

  it('erkennt Führungsdienste in der lstsim-Liste', () => {
    expect(fuehrungsTyp({ typ: 'Inaktiv', funk: 'RK MSP 10/2 (ELRD)', dienst: [] })).toBe('ELRD');
    expect(fuehrungsTyp({ typ: 'Inaktiv', funk: 'KAT WÜ 6/51 (ORGL)', dienst: [] })).toBe('ORGL');
    expect(fuehrungsTyp({ typ: 'Inaktiv', funk: 'KAT MSP 76/5 (LNA)', dienst: [] })).toBe('LNA');
    expect(fuehrungsTyp({ typ: 'Inaktiv', funk: 'RK MSP 41/71/70 (UG)', dienst: [] })).toBe('UGRETT');
    expect(fuehrungsTyp({ typ: 'RTW', funk: 'RK VOL 71/70', dienst: [] })).toBeNull();
    expect(fuehrungsTyp({ typ: 'Inaktiv', funk: 'RK MSP 10/4', dienst: [] })).toBeNull();
  });

  it('übernimmt ELRD und Co. einmalig in ältere Leitstellen, ohne eigene Änderungen danach zu überschreiben', () => {
    const alt = { vehicleTypes: DEFAULT_VEHICLE_TYPES.filter((t) => t.id !== 'ELRD'), stichworte: [{ code: 'RD 3', label: '', category: 'RD' as const, aao: { RTW: 2, NEF: 1 } }] };
    ensureFuehrung(alt);
    expect(alt.vehicleTypes.some((t) => t.id === 'ELRD')).toBe(true);
    expect(alt.stichworte[0].aao).toEqual({ RTW: 2, NEF: 1, ELRD: 1 });
    delete (alt.stichworte[0].aao as Record<string, number>).ELRD;
    ensureFuehrung(alt);
    expect(alt.stichworte[0].aao).toEqual({ RTW: 2, NEF: 1 });
    expect(DEFAULT_STICHWORTE.find((s) => s.code === 'RD 1')?.aao).toEqual({ RTW: 1 });
  });

  it('ELRD außerhalb der Dienstzeit in Rufbereitschaft statt außer Dienst', () => {
    const scn = wuerzburg();
    scn.settings.startClock = 2 * 60;
    const game = new Game(scn, { seed: 4, startDate: new Date(2026, 11, 29) });
    const p = game.addPlayer('D', 'dispatcher');
    game.handle(p.id, { a: 'start' });
    game.tick(1000);
    const elrd = game.units.find((u) => u.callsign === 'Rotkreuz Kitzingen 10/2')!;
    expect(elrd.status).toBe(2);
    expect(elrd.rufbereit).toBe(true);
  });
});

describe('UG Rett als Rückfallebene', () => {
  it('wird nur vorgeschlagen, wenn kein Regel-RTW innerhalb der Hilfsfrist kommt', () => {
    const scn = wuerzburg();
    const game = new Game(scn, { seed: 5 });
    const p = game.addPlayer('D', 'dispatcher');
    game.handle(p.id, { a: 'start' });
    const graph = new RoadGraph(scn);
    const ug = game.units.find((u) => u.callsign === 'Rotkreuz Main-Spessart 42/71/70')!;
    const inc = { id: 'x', x: ug.x + 200, y: ug.y } as IncidentState;
    const vorschlag = () => computeProposal(scn, graph, game.units, inc, { RTW: 1 }, game.time);
    // Regel-RTW Lohr steht an derselben Wache: kein Bedarf für die UG Rett
    expect(vorschlag().map((x) => x.unitId)).not.toContain(ug.id);
    // Alle Regel-RTW belegt: jetzt die UG Rett, mit Hinweis
    for (const u of game.units) if (u.type === 'RTW') u.incidentId = 'belegt';
    const v = vorschlag();
    expect(v).toEqual([expect.objectContaining({ unitId: ug.id, need: 'RTW', rueckfall: true })]);
  });
});

describe('1. RTW und ELRD an der Einsatzstelle', () => {
  it('1. RTW führt und meldet, ELRD übernimmt und meldet bei größerer Lage fortlaufend', () => {
    const scn = wuerzburg();
    const game = new Game(scn, { seed: 11 });
    const { p, inc } = einsatz(game, 'rd_manv', 'RD 3');
    const vorschlag = game.proposal(inc.id);
    const typen = vorschlag.map((x) => game.units.find((u) => u.id === x.unitId)!.type);
    expect(typen).toContain('ELRD');
    game.handle(p.id, { a: 'alarm', incidentId: inc.id, unitIds: vorschlag.map((x) => x.unitId) });
    const texte = laufen(game, p, 3 * 3600_000, () => inc.status === 'abgeschlossen');
    const alle = texte.map((x) => x.text).join('\n');
    expect(alle).toMatch(/Erstmeldung 1\. RTW|Lagemeldung 1\. RTW|Lagemeldung ELRD/);
    expect(alle).toMatch(/übernehmen die Einsatzleitung Rettungsdienst|Lagemeldung ELRD/);
    expect(game.score.events.some((e) => /ELRD rechtzeitig alarmiert/.test(e.text))).toBe(true);
  });

  it('Großschadenslage: ELRD meldet Sichtung, Verlauf und Abschluss', () => {
    const scn = wuerzburg();
    const game = new Game(scn, { seed: 21 });
    const { p, inc, truth } = einsatz(game, 'gsl_tribuene', 'RD MANV 10 – 15');
    // Alles alarmieren, was die Lage braucht (auch die Feuerwehr), damit sie abgearbeitet wird
    const ids = computeProposal(scn, new RoadGraph(scn), game.units, inc, truth.needs, game.time).map((x) => x.unitId);
    expect(ids.map((id) => game.units.find((u) => u.id === id)!.type)).toEqual(expect.arrayContaining(['ELRD', 'ORGL', 'LNA', 'UGSANEL']));
    game.handle(p.id, { a: 'alarm', incidentId: inc.id, unitIds: ids });
    const texte = laufen(game, p, 5 * 3600_000, () => inc.status === 'abgeschlossen');
    const elrd = texte.filter((x) => /ELRD/.test(x.text)).map((x) => x.text);
    if (process.env.DEBUG_FUE) console.log(texte.map((x) => `${x.cs}: ${x.text}`).join('\n'), inc.status, inc.log?.slice(-30));
    expect(elrd.some((t) => /Sichtungsergebnis: \d+x SK I/.test(t))).toBe(true);
    expect(elrd.filter((t) => /Lagemeldung ELRD: .*Patienten versorgt/.test(t)).length).toBeGreaterThanOrEqual(2);
    expect(elrd.some((t) => /Abschlussmeldung ELRD/.test(t))).toBe(true);
  });
});
