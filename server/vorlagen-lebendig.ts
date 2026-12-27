// Vorlagen und Formulierungen, die Einsätze abwechslungsreicher machen:
// weitere Formulierungen für häufige Einsätze, Einsätze passend zu Uhrzeit und Wochentag,
// Stammanrufer und Folgeeinsätze an derselben Adresse.
import type { QuestionId } from '../shared/types';
import type { IncidentTemplate } from './callgen';

/** Einsätze, die vor allem zu bestimmten Zeiten vorkommen (Häufigkeit über ZEIT_FAKTOR in lebendig.ts) */
export const ZEIT_VORLAGEN: IncidentTemplate[] = [
  {
    id: 'rd_disko',
    role: 'personal', sex: 'w', age: [16, 21],
    stichwort: 'RD 2',
    schlagwort: '#R0111',
    weight: 0.35,
    where: 'strasse',
    patients: [{ specialty: 'Innere Medizin', desc: 'Alkoholintoxikation, kaum erweckbar' }],
    opening: [
      'Ja, hier ist die Security vom Club. Vor dem Eingang liegt ein junges Mädel, die ist nicht mehr ansprechbar.',
      'Servus, Türsteher hier. Bei uns vor der Tür ist eine Junge zusammengeklappt, die hat ordentlich was getrunken.',
    ],
    answers: {
      was: ['Die Freundinnen sagen, sie hat Shots getrunken, ziemlich viele. Dann ist sie draußen umgekippt.', 'Keine Ahnung genau, die war schon drinnen ziemlich betrunken. Jetzt liegt sie da.'],
      zustand: ['Sie reagiert kaum, nur wenn man sie kräftig anspricht. Gekotzt hat sie auch.'],
      atmung: ['Ja, sie atmet. Ganz ruhig.'],
      bewusstsein: ['Wenn ich sie zwick, macht sie kurz die Augen auf, mehr nicht.'],
      wieviele: ['Nur die eine. Sie ist vielleicht {alter}.'],
      alter: ['Laut Ausweis {alter}.'],
      gefahr: ['Nein, wir passen auf, die Leute halten Abstand.'],
      zugang: ['Wir stehen direkt vor dem Eingang, ich winke Ihnen.'],
    },
    lage: 'Junge Patientin mit schwerer Alkoholintoxikation, somnolent, Schutzreflexe vorhanden, Transport zur Überwachung.',
    workMin: [12, 18],
  },
  {
    id: 'thl_vu_stau',
    role: 'passant', sex: 'm', age: [25, 60],
    stichwort: 'THL 2',
    schlagwort: '#T2810',
    polizei: true,
    weight: 0.4,
    where: 'strasse',
    needs: { HLF: 1, RTW: 2 },
    patients: [
      { specialty: 'Chirurgie', desc: 'HWS-Distorsion' },
      { specialty: 'Chirurgie', desc: 'Prellung Thorax durch Gurt' },
    ],
    opening: [
      'Hallo, ich steh hier im Berufsverkehr, da sind gerade drei Autos aufeinander aufgefahren.',
      'Ja, grüß Gott, hier hat es im Stau gekracht, gleich mehrere Autos.',
    ],
    answers: {
      was: ['Drei Autos hintereinander, der Letzte hat wohl nicht gebremst. Da dampft es aus einem Motor.'],
      zustand: ['Zwei Leute sind ausgestiegen und halten sich den Nacken, eine Frau sitzt noch drin und sagt, ihr tut die Brust weh.'],
      wieviele: ['Zwei Verletzte, glaub ich. Eingeklemmt ist keiner.'],
      gefahr: ['Es läuft Kühlwasser aus, und die Spur ist komplett dicht.'],
    },
    lage: 'Auffahrunfall drei Pkw, zwei leichtverletzte Personen, auslaufende Betriebsstoffe, Fahrbahn teilweise gesperrt.',
    workMin: [20, 30],
  },
  {
    id: 'rd_kita',
    role: 'personal', sex: 'm', age: [3, 6],
    stichwort: 'RD 1',
    schlagwort: '#R7001',
    weight: 0.3,
    where: 'objekt',
    objectKinds: ['schule'],
    patients: [{ specialty: 'Pädiatrie', desc: 'Kind, Sturz vom Klettergerüst, V. a. Unterarmfraktur' }],
    opening: ['Grüß Gott, hier ist die Kita im {objekt}. Ein Kind ist vom Klettergerüst gefallen.'],
    answers: {
      was: ['Er ist vom Klettergerüst gerutscht, ungefähr einen Meter, und auf den Arm gefallen. Der Unterarm sieht schief aus.'],
      zustand: ['Er weint, ist aber ganz wach. Den Kopf hat er sich nicht angeschlagen, das haben wir gesehen.'],
      wieviele: ['Nur der Kleine, er ist {alter}.'],
      alter: ['{alter} Jahre.'],
      gefahr: ['Nein. Die Eltern haben wir schon angerufen.'],
      zugang: ['Bitte zum Spielplatz hinter dem Gebäude, eine Kollegin wartet am Tor.'],
      vorerkrankung: ['Nicht dass wir wüssten, Allergien hat er keine.'],
    },
    lage: 'Kind mit V. a. distale Unterarmfraktur nach Sturz aus geringer Höhe, kreislaufstabil, Transport in die Kinderchirurgie, Eltern informiert.',
    workMin: [10, 15],
  },
];

/** Stammanrufer und Folgeeinsätze: kommen nicht zufällig, sondern nur über lebendig.ts */
export const SONDER_VORLAGEN: IncidentTemplate[] = [
  {
    id: 'stamm_pfister_sturz',
    role: 'selbst', sex: 'w', age: [86, 86],
    stichwort: 'RD 1',
    schlagwort: '#R6000',
    weight: 0,
    where: 'wohnung',
    opening: ['Ja, grüß Gott, hier ist die {nachname}. Ich bin schon wieder hingefallen, ich komm nicht mehr hoch.', 'Hallo? Hier ist die Frau {nachname}... ich lieg wieder im Flur.'],
    answers: {
      was: ['Ich bin über den Teppich gestolpert. Wie letztes Mal halt.', 'Ich wollte ins Bad und dann hat es mich hingesetzt.'],
      zustand: ['Wehtun tut eigentlich nichts. Ich komm halt nicht hoch, die Beine wollen nicht.'],
      wieviele: ['Nur ich, ich wohn allein, seit mein Mann tot ist.'],
      alter: ['Ich bin {alter}.'],
      gefahr: ['Nein, nur ich.'],
      zugang: ['Der Schlüssel liegt unter dem Blumentopf vor der Tür, das wissen Ihre Leute schon.'],
      vorerkrankung: ['Zucker hab ich, und das Herz. Und die Beine halt.'],
      verabschieden: ['Danke schön. Und entschuldigen Sie die Umstände.'],
    },
    lage: 'Patientin nach Sturz in der Wohnung unverletzt, aufgerichtet, kein Transport erforderlich, Pflegedienst informiert.',
    workMin: [10, 15],
  },
  {
    id: 'stamm_pfister_schwindel',
    role: 'selbst', sex: 'w', age: [86, 86],
    stichwort: 'RD 1',
    schlagwort: '#R3000',
    weight: 0,
    where: 'wohnung',
    patients: [{ specialty: 'Innere Medizin', desc: 'Schwindel, Herzrhythmusstörung' }],
    opening: ['Grüß Gott, hier ist nochmal die {nachname}. Mir ist so schwindlig, und das Herz stolpert so.'],
    answers: {
      was: ['Seit dem Mittagessen. Das Herz schlägt so unregelmäßig, und mir dreht sich alles.'],
      zustand: ['Ich sitz im Sessel, aufstehen trau ich mich nicht.'],
      wieviele: ['Nur ich.'],
      alter: ['{alter} bin ich.'],
      gefahr: ['Nein.'],
      zugang: ['Der Schlüssel liegt unter dem Blumentopf vor der Tür.'],
      vorerkrankung: ['Zucker und das Herz. Die Tabletten hab ich heut genommen, glaub ich.'],
    },
    lage: 'Patientin mit Schwindel und neu aufgetretener absoluter Arrhythmie, Kreislauf stabil, Transport zur Abklärung.',
    workMin: [12, 18],
  },
  {
    id: 'stamm_pfister_einsam',
    role: 'selbst', sex: 'w', age: [86, 86],
    stichwort: '',
    weight: 0,
    where: 'wohnung',
    opening: ['Grüß Gott, hier ist die {nachname}. Entschuldigen Sie, ich wollte nur... es ist halt so still heute.'],
    answers: {
      was: ['Eigentlich fehlt mir nichts. Ich hab nur gedacht, ich ruf mal an, ob da jemand ist.'],
      zustand: ['Mir geht es gut, wirklich. Ich bin halt allein.'],
      wieviele: ['Nur ich.'],
      gefahr: ['Nein, nein.'],
      verabschieden: ['Ja, Sie haben recht. Danke, dass Sie mit mir geredet haben.'],
    },
    lage: '',
    workMin: [5, 5],
  },
  {
    id: 'stamm_koelbl',
    role: 'passant', sex: 'm', age: [58, 58],
    stichwort: 'RD 1',
    schlagwort: '#R0101',
    weight: 0,
    where: 'strasse',
    patients: [{ specialty: 'Chirurgie', desc: 'Alkoholintoxikation, Platzwunde am Kopf' }],
    opening: [
      'Servus, da liegt wieder der Manfred, der ist voll und kommt nicht mehr hoch.',
      'Hallo, da liegt ein Mann auf dem Gehweg. Ich glaub, das ist der, der da immer sitzt.',
    ],
    answers: {
      was: ['Der trinkt halt, der sitzt hier fast jeden Tag. Heute ist er umgekippt und mit dem Kopf aufgeschlagen.'],
      zustand: ['Er brummelt was. Am Hinterkopf blutet er ein bisschen.'],
      wieviele: ['Nur der Manfred.'],
      alter: ['So Ende fünfzig, schätz ich.'],
      gefahr: ['Nein, der tut keinem was.'],
      vorerkrankung: ['Keine Ahnung. Der trinkt halt.'],
    },
    lage: 'Bekannter Patient, stark alkoholisiert, Platzwunde am Hinterkopf, Transport zur Versorgung und Überwachung.',
    workMin: [10, 15],
  },
  {
    id: 'folge_glutnest',
    role: 'angehoerig',
    stichwort: 'B 1',
    schlagwort: '#B1118',
    weight: 0,
    where: 'wohnung',
    opening: [
      'Hallo, bei uns hat es heute schon gebrannt, die Feuerwehr war schon da. Jetzt riecht es wieder total nach Rauch!',
      'Grüß Gott, die Feuerwehr war vorhin bei uns wegen dem Brand. Jetzt qualmt es schon wieder aus der Wand!',
    ],
    answers: {
      was: ['Neben dem Fenster, da wo es vorhin gebrannt hat, kommt wieder Rauch aus der Decke.'],
      zustand: ['Verletzt ist keiner, wir sind alle draußen.'],
      wieviele: ['Nein, niemand verletzt.'],
      gefahr: ['Ich weiß nicht, ob das wieder richtig anfängt. Flammen seh ich keine.'],
    },
    lage: 'Glutnest in der Zwischendecke wieder aufgeflammt, Decke geöffnet, Nachlöscharbeiten mit Wärmebildkamera.',
    workMin: [20, 35],
  },
  {
    id: 'folge_doch_schlechter',
    role: 'angehoerig',
    stichwort: 'RD 1',
    schlagwort: '#R1000',
    weight: 0,
    where: 'wohnung',
    patients: [{ specialty: 'Innere Medizin', desc: 'Zustandsverschlechterung nach Transportverweigerung' }],
    opening: [
      'Ich hab heute schon mal angerufen, Ihre Kollegen waren schon da, wegen {HerrFrau} {nachname}. Mitfahren wollte {er} nicht, aber jetzt geht es {ihm} richtig schlecht.',
      'Hallo, Ihre Leute waren vorhin schon bei {HerrFrau} {nachname}. Jetzt ist es viel schlimmer, {er} will jetzt doch ins Krankenhaus.',
    ],
    answers: {
      was: ['{Er} ist ganz schwach, kann nicht mehr allein aufstehen, und schwindlig ist {ihm} auch.'],
      zustand: ['{Er} ist wach, aber ganz blass und redet langsamer als sonst.'],
      wieviele: ['Nur {er}.'],
      gefahr: ['Nein.'],
    },
    lage: 'Patient nach vorheriger Transportverweigerung mit Zustandsverschlechterung, jetzt einverstanden, Transport zur Abklärung.',
    workMin: [12, 18],
  },
];

/** Weitere Formulierungen für häufige Einsätze: werden zu den Sätzen der Vorlage hinzugenommen */
export const VARIANTEN: Record<string, { opening?: string[]; answers?: Partial<Record<QuestionId, string[]>> }> = {
  rd_chest: {
    opening: ['Hallo... bitte... mir drückt es so auf der Brust, als ob einer draufsitzt.', 'Grüß Gott, ich glaub, ich hab was mit dem Herzen. Es tut so weh in der Brust.'],
    answers: {
      was: ['Das kam vorhin ganz plötzlich, beim Treppensteigen. Es strahlt in den Arm aus.', 'Seit ungefähr einer halben Stunde. Wie ein Ring um die Brust, und es geht nicht weg.'],
      zustand: ['Ich bin klatschnass geschwitzt und mir ist übel.', 'Ich sitz am Boden, aufstehen trau ich mich nicht.'],
    },
  },
  rd_cpr: {
    opening: ['Schnell, bitte! Mein Mann ist am Küchentisch zusammengesackt und rührt sich nicht!', 'Hilfe, mein Opa ist umgefallen und atmet nicht richtig!'],
    answers: {
      was: ['Er hat noch gesagt, ihm ist komisch, und dann ist er einfach umgekippt.', 'Er saß beim Fernsehen und ist plötzlich vom Sessel gerutscht.'],
      zustand: ['Er ist ganz grau im Gesicht und reagiert überhaupt nicht, nur so ein Röcheln ab und zu!'],
    },
  },
  rd_stroke: {
    opening: ['Hallo, mit meiner Mutter stimmt was nicht, sie redet so komisch und das Gesicht hängt.', 'Grüß Gott, meine Mama kann auf einmal den Arm nicht mehr bewegen.'],
    answers: {
      was: ['Beim Frühstück hat sie plötzlich die Tasse fallen lassen, und jetzt findet sie die Wörter nicht.', 'Die rechte Seite ist irgendwie schlaff, und sie lallt, dabei trinkt sie gar nichts.'],
      zustand: ['Sie schaut mich an, aber versteht nicht richtig, was ich sag.'],
    },
  },
  rd_breath: {
    opening: ['Bitte kommen Sie, mein Sohn bekommt keine Luft mehr, das Asthmaspray wirkt nicht!'],
    answers: {
      was: ['Er hat Asthma, und heute ist es ganz schlimm. Er sitzt nach vorne gebeugt und ringt nach Luft.'],
      zustand: ['Er kann nur noch einzelne Wörter sagen, die Lippen sind so bläulich.'],
    },
  },
  b_muell: {
    opening: ['Hallo, bei uns im Hof brennen die Mülltonnen!', 'Grüß Gott, da hat einer eine Mülltonne angezündet, das brennt lichterloh.'],
    answers: { was: ['Eine große Restmülltonne, die Flammen sind schon ziemlich hoch.', 'Zwei Tonnen nebeneinander, die eine brennt richtig, die andere fängt grad an.'] },
  },
  rd_hilflos: {
    opening: ['Hallo, an der Bushaltestelle liegt ein Mann und rührt sich kaum.', 'Grüß Gott, hier sitzt ein Mann zusammengesackt auf der Bank, der reagiert komisch.'],
    answers: {
      was: ['Keine Ahnung, der lag schon da, als ich gekommen bin. Neben ihm steht eine Bierflasche.'],
      zustand: ['Wenn man ihn anspricht, macht er kurz die Augen auf. Atmen tut er.'],
    },
  },
  thl_tuer: {
    opening: ['Hallo, meine Nachbarin geht nicht ans Telefon und macht nicht auf, ich hab Angst, dass was passiert ist.'],
    answers: { was: ['Seit zwei Tagen hab ich sie nicht gesehen, der Briefkasten quillt über.'] },
  },
  rd_kollaps: {
    opening: ['Hallo, im Supermarkt ist gerade ein Mann umgekippt!', 'Grüß Gott, hier ist eine Frau in der Fußgängerzone zusammengebrochen.'],
    answers: { was: ['Er war an der Kasse und ist auf einmal weggesackt. Aufgeschlagen ist er nicht.'] },
  },
  rd_bauch: {
    opening: ['Hallo, ich hab solche Bauchschmerzen, ich kann nicht mehr gerade stehen.'],
    answers: { was: ['Seit gestern Abend wird es immer schlimmer, jetzt ist es rechts unten ganz arg. Fieber hab ich auch.'] },
  },
  b_pkw: {
    opening: ['Hallo, auf dem Parkplatz brennt ein Auto!', 'Da qualmt es aus einem Auto, und jetzt sieht man Flammen!'],
    answers: { was: ['Vorne aus der Motorhaube kommen Flammen, das ist ein Kleinwagen.'] },
  },
  thl_vu_leicht: {
    opening: ['Grüß Gott, hier sind gerade zwei Autos zusammengestoßen.', 'Hallo, an der Kreuzung hat es geknallt, zwei Autos.'],
    answers: { was: ['Einer ist beim Abbiegen dem anderen reingefahren. Da läuft was aus.'] },
  },
  rd_rad: {
    opening: ['Hallo, hier ist ein Radfahrer vor mir gestürzt, der hält sich die Schulter.'],
    answers: { was: ['Der ist in die Straßenbahnschiene gekommen und dann hingefallen.'] },
  },
  rd_krampf: {
    answers: { was: ['Er hat auf einmal komisch geschaut, dann ist er umgefallen und hat am ganzen Körper gezuckt.'] },
  },
  rd_sport: {
    opening: ['Grüß Gott, wir sind auf dem Sportplatz, einer von uns ist umgeknickt und kann nicht mehr auftreten.'],
  },
  rd_hypo: {
    answers: { was: ['Er hat heute früh sein Insulin gespritzt und dann kaum gefrühstückt. Jetzt ist er so verwirrt.'] },
  },
};
