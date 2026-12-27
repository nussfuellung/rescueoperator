import { describe, expect, it } from 'vitest';
import { generateScenario, mulberry32 } from '../shared/mapgen';
import { Game } from '../server/game';
import { rollVerlauf, type Verlauf } from '../server/verlauf';

type Internals = {
  callTruth: Map<string, { pos: { x: number; y: number }; address: string; stichwort: string }>;
  incTruth: Map<string, { verlauf?: Verlauf; needs: Record<string, number>; patients: { unitId?: string }[] }>;
};
const intern = (g: Game) => g as unknown as Internals;
const run = (game: Game, ms: number, until?: () => boolean) => {
  for (let t = 0; t < ms; t += 1000) {
    game.tick(1000);
    if (until?.()) return;
  }
};

/** Einsatz anlegen; needs und Verlauf werden festgelegt, damit nur die Nachforderung über den Ablauf entscheidet */
function einsatz(tpl: string, needs: Record<string, number>, verlauf?: Verlauf) {
  const scn = generateScenario({ seed: 4711, towns: 8 });
  scn.settings.callsPerHour = 0;
  scn.settings.bmaPerHour = 0;
  const game = new Game(scn, { seed: 4 });
  const p = game.addPlayer('D', 'dispatcher');
  game.handle(p.id, { a: 'start' });
  const call = game.spawnCall(tpl)!;
  game.handle(p.id, { a: 'answerCall', callId: call.id });
  const t = intern(game).callTruth.get(call.id)!;
  game.handle(p.id, { a: 'createIncident', callId: call.id, stichwort: t.stichwort, address: t.address, x: t.pos.x, y: t.pos.y, note: '', patients: 1 });
  const inc = game.incidents[0];
  const truth = intern(game).incTruth.get(inc.id)!;
  truth.needs = needs;
  truth.verlauf = verlauf;
  const alarm = (type: string) => {
    const u = game.units.find((x) => x.type === type && x.task === 'station')!;
    game.handle(p.id, { a: 'alarm', incidentId: inc.id, unitIds: [u.id] });
    return u;
  };
  /** Alle übrigen Fahrzeuge, die den Typ ersetzen können, außer Dienst nehmen */
  const keiner = (...fills: string[]) => {
    for (const u of game.units) {
      const typ = scn.vehicleTypes.find((x) => x.id === u.type);
      if (!u.incidentId && typ?.fills.some((f) => fills.includes(f))) u.baseStatus = 6;
    }
  };
  const transportiert = () => truth.patients.some((x) => x.unitId);
  return { game, inc, alarm, keiner, transportiert };
}

describe('Transport ohne Notarzt oder RTW', () => {
  it('RTW transportiert selbst, wenn kein Notarzt verfügbar ist', () => {
    const { game, inc, alarm, keiner, transportiert } = einsatz('rd_chest', { RTW: 1, NEF: 1 });
    alarm('RTW');
    keiner('NEF');
    run(game, 60 * 60_000, transportiert);
    expect(transportiert()).toBe(true);
    expect(inc.log.some((l) => /Kein Notarzt verfügbar, wir transportieren den Patienten ohne Notarzt/.test(l.text))).toBe(true);
  });

  it('wartet weiter auf die Alarmierung, solange ein Notarzt frei ist', () => {
    const { game, inc, alarm } = einsatz('rd_chest', { RTW: 1, NEF: 1 });
    alarm('RTW');
    run(game, 30 * 60_000);
    expect(inc.log.some((l) => /ohne Notarzt/.test(l.text))).toBe(false);
  });

  it('KTW transportiert selbst, wenn kein RTW verfügbar ist', () => {
    const { game, inc, alarm, keiner, transportiert } = einsatz('rd_fall', { RTW: 1 });
    const ktw = alarm('KTW');
    keiner('RTW');
    run(game, 60 * 60_000, transportiert);
    expect(transportiert()).toBe(true);
    expect(ktw.hasPatient).toBe(true);
    expect(inc.log.some((l) => /Kein RTW verfügbar, wir transportieren den Patienten selbst mit dem KTW/.test(l.text))).toBe(true);
  });

  it('Reanimation ohne verfügbaren Notarzt endet nach Rücksprache mit dem Telenotarzt', () => {
    const input = { tplId: 'rd_cpr', stichwort: 'RD 2', where: 'wohnung', lage: 'Patient reanimationspflichtig, Reanimation läuft.', needs: { RTW: 1, NEF: 1 }, patients: 1 };
    let v: Verlauf | undefined;
    for (let s = 1; s < 500 && v?.rea !== 'rosc'; s++) v = rollVerlauf(input, mulberry32(s), () => true);
    const { game, inc, alarm, keiner, transportiert } = einsatz('rd_cpr', { RTW: 1, NEF: 1 }, v);
    alarm('RTW');
    keiner('NEF');
    run(game, 90 * 60_000, transportiert);
    expect(inc.lage).toMatch(/ROSC nach \d+ Minuten Reanimation, kein Notarzt verfügbar/);
    expect(transportiert()).toBe(true);
  });
});
