import { describe, expect, it } from 'vitest';
import { generateScenario } from '../shared/mapgen';
import { Game } from '../server/game';

function spiel(speed: number) {
  const scn = generateScenario({ seed: 4711, towns: 8 });
  scn.settings.callsPerHour = 0;
  scn.settings.bmaPerHour = 0;
  const game = new Game(scn, { seed: 1 });
  const p = game.addPlayer('D', 'dispatcher');
  game.handle(p.id, { a: 'start' });
  game.handle(p.id, { a: 'speed', speed });
  return { scn, game, p };
}

describe('Vorspulen', () => {
  it('Einsätze laufen in Echtzeit so viel schneller ab, wie vorgespult wird', () => {
    const dauer = (speed: number) => {
      const { scn, game, p } = spiel(speed);
      const town = scn.towns[1];
      game.handle(p.id, { a: 'createIncident', stichwort: 'THL 1', address: 'Test', x: town.x, y: town.y, note: '', patients: 0, alarmAao: true });
      const inc = game.incidents[0];
      let real = 0;
      while (inc.status !== 'abgeschlossen' && real < 3_600_000) {
        game.tick(100);
        real += 100;
      }
      expect(inc.status).toBe('abgeschlossen');
      return real;
    };
    const normal = dauer(1);
    expect(dauer(8)).toBeLessThan(normal / 6);
  });

  it('Anrufer legen beim Vorspulen nicht schneller auf (Reaktionszeit des Spielers bleibt Echtzeit)', () => {
    const { game } = spiel(8);
    (game as unknown as { spawnCall: () => void }).spawnCall();
    const call = game.calls.find((c) => c.kind === '112')!;
    expect(call.state).toBe('ringing');
    // 30 s Echtzeit sind bei 8-fach vier Spielminuten, der Anrufer wartet trotzdem noch
    for (let i = 0; i < 300; i++) game.tick(100);
    expect(call.state).toBe('ringing');
    // Nach 90 s Echtzeit gibt er auf
    for (let i = 0; i < 700 && call.state === 'ringing'; i++) game.tick(100);
    expect(call.missed).toBe(true);
  });

  it('Sprechwünsche kosten bei 8-fach nicht schon nach wenigen Sekunden Punkte', () => {
    const { game } = spiel(8);
    const u = game.units[0];
    (game as unknown as { requestSpeak: (u: unknown, kind: string, text: string, group?: string, prio?: boolean) => void }).requestSpeak(u, 'info', 'Test', undefined, true);
    const vorher = game.score.points;
    // 20 s Echtzeit (fast drei Spielminuten): Status 0 ist noch nicht überfällig
    for (let i = 0; i < 200; i++) game.tick(100);
    expect(game.score.points).toBe(vorher);
    for (let i = 0; i < 300; i++) game.tick(100);
    expect(game.score.points).toBeLessThan(vorher);
  });

});
