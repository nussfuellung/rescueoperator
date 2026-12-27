// Abwechslung im Spielverlauf: Eigenheiten der Anrufer, Zugangsdetails, Mehrfachmeldungen,
// Ereignisse auf der Anfahrt, Häufigkeit nach Uhrzeit und Wochentag, Stammanrufer.
// Reine Daten und Funktionen; eingebunden wird alles in game.ts.
import type { QuestionId } from '../shared/types';
import type { CallerRole, LocationKind } from './callgen';

type Rng = () => number;
const pick = <T>(rng: Rng, arr: T[]): T => arr[Math.floor(rng() * arr.length)];

// ---------- Eigenheiten der Anrufer ----------

/** Wie der Anrufer spricht: redet viel, hört schlecht, spricht wenig Deutsch oder ist ein Kind */
export type Eigenheit = 'redselig' | 'schwerhoerig' | 'fremdsprachig' | 'kind';

/** "mein Opa", "meine Mama" … je nach Alter und Geschlecht des Patienten */
const angehoeriger = (alt: boolean, m: boolean) => (m ? `mein ${alt ? 'Opa' : 'Papa'}` : `meine ${alt ? 'Oma' : 'Mama'}`);
const gross = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Eröffnungssätze, wenn ein Kind für einen Angehörigen anruft (nur bei passenden Einsätzen) */
const KIND_EROEFFNUNG: Record<string, (wer: string, m: boolean) => string> = {
  rd_cpr: (wer) => `Hallo? ${gross(wer)} ist umgefallen und wacht nicht mehr auf!`,
  rd_hypo: (wer, m) => `Hallo... ${wer} ist ganz komisch, schwitzt so und redet nicht richtig. ${m ? 'Der' : 'Die'} hat Zucker.`,
  rd_fall: (wer, m) => `Hallo? ${gross(wer)} ist hingefallen und kommt nicht mehr hoch. ${m ? 'Er' : 'Sie'} weint.`,
  rd_stroke: (wer) => `Hallo... ${wer} redet so komisch, und das Gesicht ist ganz schief.`,
};

export function kindEroeffnung(tplId: string, alter: number, sex: 'm' | 'w'): string | undefined {
  const f = KIND_EROEFFNUNG[tplId];
  return f ? `(Kinderstimme) ${f(angehoeriger(alter >= 60, sex === 'm'), sex === 'm')}` : undefined;
}

export interface EigenheitKontext {
  tplId: string;
  role?: CallerRole;
  alter: number;
  /** Polizei, Krankentransport, Terminfahrt, Fehlanruf oder Vorlage mit eigener Stimmung: keine Eigenheit */
  ohne: boolean;
}

export function rollEigenheit(rng: Rng, k: EigenheitKontext): Eigenheit | undefined {
  if (k.ohne || k.role === 'personal' || k.role === 'polizei') return undefined;
  if (KIND_EROEFFNUNG[k.tplId] && k.role === 'angehoerig' && rng() < 0.2) return 'kind';
  const r = rng();
  if (r < 0.08) return 'redselig';
  if (r < 0.14 && (k.role !== 'selbst' || k.alter >= 70)) return 'schwerhoerig';
  if (r < 0.2) return 'fremdsprachig';
  return undefined;
}

const REDSELIG_START = [
  'Also, ich sag es Ihnen gleich, ich ruf sonst nie an, wirklich nie.',
  'Ich hab erst überlegt, ob ich meinen Sohn anrufe, aber der geht ja nie ran.',
  'Entschuldigen Sie, ich bin ganz durcheinander, ich weiß gar nicht, wo ich anfangen soll.',
];
const REDSELIG_ABSCHWEIFER = [
  'Das hatte meine Schwägerin übrigens auch mal, die war dann drei Wochen in der Reha.',
  'Wissen Sie, der Hausarzt hat ja letzte Woche noch gesagt, es ist alles in Ordnung.',
  'Und heute Morgen war noch alles normal, wir waren sogar noch beim Bäcker.',
  'Ich hab ja gleich gesagt, das kommt vom Wetter.',
  'Die Nachbarin ist leider nicht da, sonst hätte ich die gefragt.',
];
const SCHWERHOERIG_NACHFRAGE = [
  'Wie bitte? Sie müssen lauter reden, ich hör so schlecht!',
  'Was? Ich versteh Sie nicht, mein Hörgerät pfeift so.',
  'Hä? Nochmal, bitte, ganz langsam und laut!',
];
const FREMDSPRACHIG_NACHFRAGE = [
  'Entschuldigung... nicht verstanden. Bitte langsam?',
  'Wie? Bitte nochmal, einfach. Mein Deutsch nicht so gut.',
];
const FREMDSPRACHIG_FUELLER = ['Ähm... ', 'Wie sagt man... ', 'Ja... ', ''];
const KIND_ANTWORT: Partial<Record<QuestionId, string[]>> = {
  alter: ['Weiß ich nicht genau. Schon alt.', 'Ähm... vierzig? Oder fünfzig? Weiß ich nicht.'],
  vorerkrankung: ['Weiß ich nicht. Manchmal nimmt der Tabletten.', 'Das weiß ich nicht.'],
  seitwann: ['Gerade eben!', 'Weiß nicht... gerade.'],
  rueckruf: ['Das ist das Handy von Mama. Die Nummer weiß ich nicht.'],
};

export function eigenheitEroeffnung(e: Eigenheit | undefined, opening: string, rng: Rng, kind?: string): string {
  if (e === 'kind' && kind) return kind;
  if (e === 'fremdsprachig') return `Hallo... bitte, mein Deutsch nicht so gut. ${opening}`;
  if (e === 'schwerhoerig') return `(laut) ${opening}`;
  if (e === 'redselig') return `${opening} ${pick(rng, REDSELIG_START)}`;
  return opening;
}

/** Schwerhörige und fremdsprachige Anrufer verstehen eine neue Frage öfter nicht auf Anhieb */
export function eigenheitNachfrage(e: Eigenheit | undefined, neueFrage: boolean, rng: Rng): string | undefined {
  if (!neueFrage) return undefined;
  if (e === 'schwerhoerig' && rng() < 0.4) return pick(rng, SCHWERHOERIG_NACHFRAGE);
  if (e === 'fremdsprachig' && rng() < 0.3) return pick(rng, FREMDSPRACHIG_NACHFRAGE);
  return undefined;
}

/** Antwort des Anrufers je nach Eigenheit umformen */
export function eigenheitAntwort(e: Eigenheit | undefined, q: QuestionId, text: string, rng: Rng): string {
  if (!e || q === 'verabschieden' || q === 'beruhigen') return text;
  switch (e) {
    case 'schwerhoerig':
      return rng() < 0.3 ? `(laut) ${text}` : text;
    case 'fremdsprachig':
      return pick(rng, FREMDSPRACHIG_FUELLER) + text;
    case 'redselig':
      return rng() < 0.45 ? `${text} ${pick(rng, REDSELIG_ABSCHWEIFER)}` : text;
    case 'kind':
      return KIND_ANTWORT[q] ? pick(rng, KIND_ANTWORT[q]!) : text;
  }
}

/** Verbindung bricht ab (Funkloch, Akku): danach ruft der Anrufer selbst zurück */
export const ABBRUCH_RUECKRUF = [
  'Hallo? Jetzt war ich weg, Entschuldigung, mein Akku ist fast leer!',
  'Hallo, ich nochmal, die Verbindung war weg. Haben Sie alles?',
  'Ja, hallo? Ich hab hier ganz schlechten Empfang. Kommt jemand?',
];

// ---------- Zugang zur Wohnung ----------

export type ZugangArt = 'tuerZu' | 'hund' | 'klingel' | 'hinterhof';

export interface Zugang {
  art: ZugangArt;
  /** Antwort des Anrufers auf die Frage nach dem Zugang */
  antwort: string;
  /** Steht das im Einsatz (Meldebild, Zusatz), sind die Kräfte vorgewarnt */
  hinweis?: RegExp;
  /** Funkmeldung der ersten Kräfte, wenn der Hinweis fehlt */
  funk?: string;
  /** Verzögerung der Erkundung ohne Hinweis, Sekunden */
  verzoegerung?: [number, number];
  /** Zusatz zur Lage; fw: Feuerwehr zur Türöffnung nötig */
  lage?: string;
  fw?: boolean;
}

const KLINGELNAMEN = ['Schreiner', 'Vogl', 'Dietz', 'Brandl', 'Seitz', 'Haas', 'Zeller'];

/** gewuenscht: genau diese Art (für Tests), sonst zufällig bei etwa jedem dritten Wohnungsnotfall */
export function rollZugang(
  rng: Rng,
  k: { where: LocationKind; role?: CallerRole; stichwort: string; nachname: string },
  gewuenscht?: ZugangArt,
): Zugang | undefined {
  if (k.where !== 'wohnung' || !k.stichwort.startsWith('RD') || k.stichwort.startsWith('RD KTP')) return undefined;
  if (!gewuenscht && rng() >= 0.3) return undefined;
  const arten: [ZugangArt, number][] = [
    ['tuerZu', k.role === 'selbst' ? 3 : 0],
    ['hund', 3],
    ['klingel', 2],
    ['hinterhof', 2],
  ];
  const total = arten.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  let art: ZugangArt = gewuenscht ?? 'hund';
  for (const [a, w] of gewuenscht ? [] : arten) {
    r -= w;
    if (w > 0 && r <= 0) {
      art = a;
      break;
    }
  }
  switch (art) {
    case 'tuerZu':
      return {
        art,
        antwort: 'Ich weiß nicht, ob ich noch zur Tür komme... die ist abgeschlossen, der Schlüssel steckt innen.',
        lage: 'Wohnungstür verschlossen, Patient kann nicht öffnen, Türöffnung durch die Feuerwehr erforderlich.',
        fw: true,
      };
    case 'hund':
      return {
        art,
        antwort: 'Wir haben einen großen Hund, der ist nicht so freundlich mit Fremden. Ich weiß nicht, ob ich ihn wegsperren kann.',
        hinweis: /hund/i,
        funk: 'Großer Hund in der Wohnung, wir kommen nicht hinein, der Halter versucht ihn wegzusperren. Verzögerung.',
        verzoegerung: [60, 150],
      };
    case 'klingel': {
      const n = pick(rng, KLINGELNAMEN.filter((x) => x !== k.nachname));
      return {
        art,
        antwort: `Bitte bei ${n} klingeln, unser Name steht nicht an der Klingel.`,
        hinweis: new RegExp(n, 'i'),
        funk: `Name ${k.nachname} am Klingelschild nicht zu finden, wir klingeln uns durch. Bitte Rückruf beim Anrufer.`,
        verzoegerung: [60, 180],
      };
    }
    case 'hinterhof':
      return {
        art,
        antwort: 'Der Eingang ist hinten im Hof, durch die Einfahrt neben der Garage. Vorne kommt man nicht rein.',
        hinweis: /hof|hinter|einfahrt|rückseite/i,
        funk: 'Kein Hauseingang auf der Vorderseite, wir suchen den Zugang. Gibt es nähere Angaben?',
        verzoegerung: [60, 150],
      };
  }
}

// ---------- Mehrfachmeldungen ----------

const BRAND_WEITERE = [
  'Ja hallo, ich seh von meinem Balkon aus eine dicke Rauchwolke, da brennt was!',
  'Ich wollte nur melden, da brennt es, man sieht schwarzen Rauch. Ist die Feuerwehr schon informiert?',
  'Hallo, da kommt Rauch aus einem Haus, ich weiß nicht, ob schon jemand angerufen hat.',
  'Grüß Gott, ich fahr gerade vorbei, da brennt was, das sieht gar nicht gut aus.',
];
const BRAND_KLEIN = ['Hallo, da brennt was am Straßenrand, eine Tonne oder so.', 'Ich seh da Flammen auf dem Gehweg, ist schon jemand unterwegs?'];
const VU_WEITERE = [
  'Ich bin gerade an einem Unfall vorbeigefahren, da stehen zwei Autos quer.',
  'Hier hat es gekracht, ist schon jemand verständigt?',
  'Hallo, da ist ein Unfall passiert, die Leute stehen schon auf der Straße.',
];

/** Eröffnungssätze weiterer Anrufer und wie viele es werden; undefined = keine Mehrfachmeldung */
export function mehrfachmeldung(rng: Rng, tpl: { id: string; stichwort: string; where: LocationKind }): string[] | undefined {
  const sw = tpl.stichwort;
  if (!['wohnung', 'strasse', 'objekt', 'ausserorts', 'autobahn'].includes(tpl.where)) return undefined;
  let pool: string[] | undefined;
  let p = 0;
  let max = 1;
  if (sw.startsWith('B') && sw !== 'B BMA') {
    const gross = /^B [2-6]/.test(sw);
    pool = gross ? BRAND_WEITERE : BRAND_KLEIN;
    p = gross ? 0.5 : 0.2;
    max = /^B [3-6]/.test(sw) ? 3 : 2;
  } else if (sw.startsWith('THL') && /vu/.test(tpl.id)) {
    pool = VU_WEITERE;
    p = 0.35;
    max = 2;
  }
  if (!pool || rng() >= p) return undefined;
  const n = 1 + Math.floor(rng() * max);
  return [...pool].sort(() => rng() - 0.5).slice(0, n);
}

/** Ortsangabe eines weiteren Anrufers: ungenauer als die des ersten */
export function ungenauerOrt(rng: Rng, address: string, spoken: string): string {
  const m = /^(.+?)\s(\d+)\w*,\s*(.+)$/.exec(address);
  if (!m) return spoken;
  const [, street, nr, town] = m;
  const n = Math.max(1, Number(nr) + Math.round(rng() * 6 - 3));
  return pick(rng, [
    `Irgendwo in der ${street} in ${town}, die Hausnummer seh ich nicht.`,
    `In ${town}, ${street}, so ungefähr Höhe Nummer ${n}.`,
    `Ich glaub, das ist in der ${street}. In ${town}.`,
  ]);
}

// ---------- Anfahrt ----------

export const HALT_TEXTE = [
  'Bahnübergang geschlossen, wir stehen. Verzögerung etwa {m} Minuten.',
  'Stehen im Stau, die Rettungsgasse bildet sich nur langsam. Verzögerung etwa {m} Minuten.',
  'Straße wegen Baustelle gesperrt, wir fahren eine Umleitung. Verzögerung etwa {m} Minuten.',
];
export const DEFEKT_TEXTE = [
  'Wir haben einen technischen Defekt am Fahrzeug und bleiben liegen. Den Einsatz können wir nicht fortsetzen, bitte ein anderes Fahrzeug alarmieren.',
  'Reifenschaden, wir kommen nicht weiter. Bitte Ersatz für den Einsatz alarmieren, wir sind außer Dienst.',
];

// ---------- Uhrzeit und Wochentag ----------

const VU = ['thl_vu_klemm', 'thl_vu_leicht', 'thl_ab_vu', 'thl_vu_wuetend', 'pol_vu_motorrad'];
const DRAUSSEN_ARBEIT = ['b_hecke', 'rd_kreissaege', 'sz_kettensaege', 'rd_sturz_leiter', 'sz_maehdrescher'];

/** Faktor auf die Häufigkeit einer Vorlage nach Uhrzeit (0–23) und Wochentag (0 = Sonntag) */
export function zeitFaktor(tplId: string, hour: number, wochentag: number): number {
  const wochenende = wochentag === 0 || wochentag === 6;
  const nacht = hour >= 22 || hour < 6;
  const abend = hour >= 18 && hour < 22;
  // Freitag- und Samstagnacht
  const partyNacht = ((wochentag === 5 || wochentag === 6) && hour >= 20) || ((wochentag === 6 || wochentag === 0) && hour < 6);
  const berufsverkehr = !wochenende && ((hour >= 6 && hour < 9) || (hour >= 16 && hour < 19));
  const schulzeit = !wochenende && hour >= 7 && hour < 16;
  switch (tplId) {
    case 'rd_disko':
      return partyNacht ? 3 : nacht ? 0.5 : 0.02;
    case 'rd_schlaegerei':
    case 'rd_messer':
      return partyNacht ? 2.5 : nacht ? 1.6 : abend ? 1.2 : 0.5;
    case 'rd_kumpel_bewusstlos':
      return partyNacht ? 2.5 : nacht ? 1.3 : 0.4;
    case 'rd_hilflos':
    case 'rd_betrunken_sturz_selbst':
      return nacht ? 1.6 : abend ? 1.2 : 0.8;
    case 'pol_haeuslich':
      return abend || nacht ? 1.5 : 0.7;
    case 'rd_schule':
    case 'rd_kita':
      return schulzeit ? 1.5 : 0;
    case 'rd_sport':
      return wochenende && hour >= 9 && hour < 19 ? 2 : hour >= 17 && hour < 21 ? 1.4 : nacht ? 0.05 : 0.6;
    case 'thl_vu_stau':
      return berufsverkehr ? 3 : !wochenende && hour >= 9 && hour < 16 ? 0.4 : 0.05;
    case 'rd_rad':
    case 'pol_vu_rad':
      return berufsverkehr ? 1.6 : nacht ? 0.2 : 1;
    case 'rd_kirche':
      return wochentag === 0 && hour >= 9 && hour < 12 ? 4 : nacht ? 0 : 0.5;
    case 'b_wohnung':
      return (hour >= 11 && hour < 13) || (hour >= 17 && hour < 20) ? 1.4 : nacht ? 0.8 : 1;
    case 'rd_heim_sturz':
      return nacht ? 1.3 : 1;
  }
  if (VU.includes(tplId)) return berufsverkehr ? 1.7 : nacht ? 0.5 : 1;
  if (DRAUSSEN_ARBEIT.includes(tplId)) return hour < 8 || hour >= 20 ? 0.05 : wochenende ? 1.6 : 1;
  return 1;
}

// ---------- Stammanrufer ----------

export interface StammPerson {
  id: string;
  vorname: string;
  nachname: string;
  /** Ruft selbst vom eigenen Festnetz an (sonst melden Passanten die Person) */
  festnetz: boolean;
  tpls: { id: string; w: number }[];
}

export const STAMM_PERSONEN: StammPerson[] = [
  {
    id: 'pfister',
    vorname: 'Hildegard',
    nachname: 'Pfister',
    festnetz: true,
    tpls: [
      { id: 'stamm_pfister_sturz', w: 3 },
      { id: 'stamm_pfister_einsam', w: 2 },
      { id: 'stamm_pfister_schwindel', w: 1 },
    ],
  },
  { id: 'koelbl', vorname: 'Manfred', nachname: 'Kölbl', festnetz: false, tpls: [{ id: 'stamm_koelbl', w: 1 }] },
];

/** Anteil der zufälligen Notrufe, die von einem Stammanrufer kommen, und Mindestabstand zwischen zwei Anrufen derselben Person */
export const STAMM_ANTEIL = 0.05;
export const STAMM_ABSTAND_MS = 40 * 60_000;

export function stammVorlage(rng: Rng, p: StammPerson): string {
  const total = p.tpls.reduce((s, t) => s + t.w, 0);
  let r = rng() * total;
  for (const t of p.tpls) {
    r -= t.w;
    if (r <= 0) return t.id;
  }
  return p.tpls[0].id;
}
