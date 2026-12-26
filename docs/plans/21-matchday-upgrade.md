# 21 – Matchday-Upgrade: richtige Daten, live, interaktiv

Status: aktiv, Phasen 1 bis 7 und 9 abgeschlossen, Phase 8 bis auf Hosting und einzelne Prüfungen fertig · Erstellt: 2026-12-22 · Nachfolger von Plan 20.

## Context

Plan 20 hat Datenkorrektheit, Proxys und Performance abgeschlossen. Die Tabellen stimmen: Am 22.12.2026 waren in der Bundesliga Spiele, Punkte und Tore aller 18 Klubs bei ESPN und OpenLigaDB gleich. Rund um die Tabelle zeigt die App aber noch Falsches, aktualisiert sich zu selten und lässt sich wenig bedienen.

**Ziel:** eine App, die man am Spieltag offen lässt. Jede Zahl stimmt, ihr Alter ist ehrlich, und alles Wichtige ist anklickbar.

**Deine Entscheidungen:** neue Heute-Seite als Start · Europapokal zuerst, nationale Pokale später · Tabellenrechner und Saison-Zeitreise · vorerst nur lokal, Hosting am Ende. Weiterhin gilt: nur echte Daten, WM bleibt Archiv.

### Was heute falsch ist oder fehlt

| Befund | Beleg | Schritt |
|---|---|---|
| **Erfundene Anstoßzeiten:** ESPN markiert offene Termine mit `timeValid: false`, die App zeigt trotzdem eine Uhrzeit | Februar 2027: La Liga 38 von 38, Serie A 40 von 40, Ligue 1 34 von 36 Spielen | B |
| **Datenalter zu jung:** gezählt wird ab Abruf im Browser. Die Tabelle kann im Proxy schon 5 Min. und im App-Cache 2 Min. alt sein | `espn/league.ts` (`coreCache`, `lastUpdated`), `rules.json` | F |
| **Dashboard bleibt stehen:** kein Intervall, kein Neuladen bei Rückkehr zum Tab | `queryClient.ts`; nur die Live-Seite pollt | H |
| **Live-Seite ist kein Spieltag:** pro Liga nur der letzte Spieltag-Ausschnitt | am 22.12. stand dort Ligue 1 vom 13.12. | J |
| **Eigentore** erscheinen als normales Tor des Schützen beim Gegner | 19 Eigentore allein im Dezember; `LiveTicker.tsx` | B |
| **Zonen fest im Code:** Europa- und Conference-League-Plätze fehlen, La Liga hat laut Feed derzeit 5 CL-Plätze | `tableZones.ts` gegen `note` im ESPN-Feed | D |
| **„Ereignisse anzeigen“ ist immer leer**, das „Spiel des Tages“ ist einfach das erste der Liste | `mapEvent` setzt `events: []`; `MatchOfTheDay.tsx` | B, P |
| **Team-Ergebnisse** beginnen mit Mai 2027, verlegte Spiele heißen „Kommend“ | `TeamDetail.tsx`, `ResultsTimeline.tsx` | B |
| **Spielerform** stammt aus Saisonsummen, nicht aus den letzten Spielen | `player-ratings.ts` | W |

### Ungenutzte Daten, heute geprüft (kostenlos, ohne Schlüssel)
- ESPN `summary?event=`: Aufstellung, Formation, Teamstatistik, Ereignisse, Textticker, Zuschauer
- ESPN `athletes/{id}/gamelog`: Tore, Vorlagen, Schüsse und Karten je Spiel
- ESPN `uefa.champions/standings`: Ligaphase mit 36 Klubs
- ESPN `standings?season=2025`: Vorsaison
- OpenLigaDB: echte Spieltagsnummern der Bundesliga

---

## Phase 1 – Richtige Daten

**A. Grundlage**
1. Diesen Plan als `docs/plans/21-matchday-upgrade.md` anlegen, `docs/plans/README.md` und `PLANS.md` ergänzen, Entscheidungen im Memory festhalten.
2. Echte Payloads als Test-Fixtures sichern: offener Termin, Eigentor, Elfmeter, Rot, verlegtes Spiel, Match-Summary, Gamelog.

**B. Falsche Anzeigen beheben**
1. `timeValid` in `espn/schemas.ts` und `Match` aufnehmen. Ohne bestätigte Zeit steht dort „Termin offen“ statt einer Uhrzeit.
2. Eigentor „(ET)“ und Elfmeter „(E)“ kennzeichnen.
3. Team-Ergebnisse trennen: nächste Spiele aufsteigend, Ergebnisse absteigend. Verlegte Spiele überall als „Verlegt“, nie als nächstes Spiel.
4. Spiele nach lokalem Kalendertag gruppieren statt nach UTC-Datum.
5. Fehlende Tabellenfelder sind ein Fehler: `statOf` liefert heute still 0. Danach greift die vorhandene Quellen-Kaskade.
6. Restenglisch übersetzen („Pts“, „FINISHED“, „Top Form“) und deutsche Klubnamen in DE anzeigen (Bayern Munich → Bayern München, FC Cologne → 1. FC Köln).

**C. Echte Spieltage**
1. Spieltagsnummern aus football-data.org übernehmen (ein Aufruf je Liga) und über Datum plus Klub zuordnen.
2. Namensabgleich aus `scripts/verify-live-data.mjs` in ein gemeinsames Modul ziehen.
3. „Spieltag 15“ statt „Runde 17 von 41“. Nachholspiele bleiben beim richtigen Spieltag. Ohne Zuordnung bleibt der Datumsbereich.

**D. Zonen und Punktabzüge**
1. Zonen aus `note` lesen, `tableZones.ts` bleibt Fallback. Neu: Europa League und Conference League, mit dem Hinweis „vorläufig“.
2. Feld `deductions` auswerten: Fußnote an der Tabelle, Prüfregel in `dataInvariants.ts` anpassen.

**E. Selbstprüfung**
1. Neue reine Funktion `lib/buildTable.ts`: Tabelle aus Spielergebnissen, mit Reihenfolge-Regeln je Liga (direkter Vergleich nach dem Muster von `worldCup/groupRanking.ts`). Regeln vorher bei den Ligen nachlesen.
2. Berechnete Tabelle mit der Feed-Tabelle vergleichen. Bei Abweichung zeigt die App „Daten werden abgeglichen“.
3. `verify:data` erweitern: OpenLigaDB als dritte Quelle, Torereignisse gegen Endstand, Spieltage, offene Termine.

## Phase 2 – Aktualität

**F. Ehrliches Datenalter**
1. Beide Proxys senden `x-proxy-fetched-at` (`SPEC.md`, `rules.json`, Node, PHP, Vertragstest).
2. `liveClient.ts` reicht den Zeitpunkt weiter, `lastUpdated` nutzt ihn statt `new Date()`.
3. Ein gemeinsames Frische-Element für alle Seiten: „vor 20 Sek.“, Quelle, Aktualisieren-Knopf.

**G. Eine Datenbasis für Spielstände**
1. `Match` und `LiveMatch` zusammenführen, mit einem Mapper für Heute, Live, Dashboard und Team. Dann kann ein Spiel nie zwei Stände zeigen.
2. Neue Abfrage je Tag und Wettbewerb (`scoreboard?dates=YYYYMMDD`).
3. Eigene Proxy-Regel für Tagesabfragen. Sie fielen sonst unter die 10-Minuten-Regel der Monatsabfragen.

**H. Aktualisierung nach Bedarf**

| Situation | Intervall |
|---|---|
| Spiel läuft | 15 Sek. (Proxy-Cache 10 Sek.) |
| Anstoß in unter 15 Min. | 30 Sek. |
| Spiele später am Tag | 5 Min. |
| Kein Spiel | kein Polling, nur bei Rückkehr zum Tab |

1. Nach einem Abpfiff Tabelle, Torjäger und Spielplan der Liga neu laden. `coreCache` und `seasonCache` dabei umgehen.
2. Bei Rückkehr zum Tab oder ins Netz veraltete Daten laden. Offline-Hinweis mit letztem Stand.
3. Fällt eine Liga aus, wird genau diese gemeldet. Heute verschwindet sie auf der Live-Seite still.

**I. Live-Tabelle**
1. Laufende Spiele per `buildTable` einrechnen, umschaltbar zwischen „Live“ und „Offiziell“.
2. Pfeile für gewonnene und verlorene Plätze, Zeilen gleiten an die neue Position (ohne Animation bei `prefers-reduced-motion`).
3. Doppelte Zählung verhindern: Nur einrechnen, wenn das Spiel in der offiziellen Zahl der Spiele noch fehlt.

## Phase 3 – Heute-Seite und Navigation

**J. Heute-Seite (`/`)**
1. Datumsleiste: gestern, heute, morgen, Kalender. Der Tag steht in der URL.
2. Reihenfolge: Favoriten, laufende Spiele, dann nach Wettbewerb gruppiert und einklappbar.
3. Filter: Alle, Live, Beendet, Favoriten.
4. Kompakte Zeilen mit Minute, Torschützen und Roten Karten. Neue Tore leuchten kurz auf.
5. Spielfreier Tag: nächster Spieltag mit Countdown statt leerer Seite.
6. `/live` leitet auf den Live-Filter um. Der Daten-Preload in `vite.config.ts` wird an die neue Startseite angepasst.

**K. Navigation**
1. Mobile Leiste: Heute, Liga, Favoriten, Suche, Mehr. Die beendete WM wandert ins Menü.
2. Schneller Ligawechsel oben auf jeder Ligaseite, mobil per Wischen.
3. Filter, Sortierung und Tabs in der URL: teilbar, und „Zurück“ stellt sie wieder her.
4. Suche mit zuletzt gesuchten Einträgen und Favoriten.

**L. Favoriten**
1. Beim ersten Besuch Lieblingsklubs wählen, überspringbar.
2. Eigene Seite: nächstes Spiel, letztes Ergebnis, Tabellenplatz und Form je Klub.
3. Stern direkt an Tabelle, Spiel und Spieler. Reihenfolge änderbar.

## Phase 4 – Match-Center

**M. Daten:** `services/espn/match.ts` mit Zod-Schema für `summary`, Abfrage je Spiel, Aktualisierung wie in H, eigene Proxy-Regel. Die Antwort ist rund 450 KB groß, deshalb nur auf der Spielseite laden und auf benötigte Felder kürzen.

**N. Seite `/:leagueId/match/:matchId`**
1. Kopf: Stand, Minute, Torschützen, Stadion, Zuschauer. Bleibt beim Scrollen kompakt sichtbar.
2. Tabs: Verlauf, Aufstellung, Statistik, Tabelle.
3. Aufstellung als Spielfeld mit Formation und Wechseln, Spieler anklickbar.
4. Statistik als Vergleichsbalken: Ballbesitz, Schüsse, Pässe, Ecken, Fouls.

**O. Zustände**
1. Vorher: Countdown, Form beider Teams, bisherige Saisonduelle.
2. Live: neue Ereignisse gleiten ein, Tore werden für Screenreader angesagt (`useScoreAnnouncements`).
3. Danach: Endstand und Auswirkung auf die Tabelle.
4. Fehlt ein Bereich, steht dort ein Hinweis. Wettquoten zeigen wir nicht.

**P. Verknüpfung:** Jede Spielzeile führt ins Match-Center. „Spiel des Tages“ wird nach Regeln gewählt: live, dann Favorit, dann beste Tabellenplätze. Spiel teilen und als Kalenderdatei (`.ics`) speichern.

## Phase 5 – Liga-Dashboard interaktiv

**Q. Tabelle**
1. Umschalter: Gesamt, Heim, Auswärts, Letzte 5, Hinrunde, Rückrunde (alles über `buildTable`).
2. Zeile aufklappen: letzte fünf und nächste drei Spiele, ohne Seitenwechsel.
3. Form-Punkte mit Gegner und Ergebnis, Klick öffnet das Spiel.
4. Aufbau straffen: Frische steht doppelt auf der Seite. Neue Tabs: Übersicht, Spiele, Tabelle, Statistik.

**R. Saison-Zeitreise**
1. Regler über alle Spieltage, mit Abspielen-Knopf und Pfeiltasten.
2. Platzierungsverlauf mit bis zu fünf Klubs, Werte per Tippen ablesbar.
3. Nachholspiele zählen ab ihrem echten Datum, das steht am Regler.

**S. Tabellenrechner**
1. Restspiele tippen, die Tabelle ändert sich sofort. Schnellwahl Sieg, Remis, Niederlage oder genaues Ergebnis.
2. „Was braucht mein Klub?“: Meister, Europa oder Klassenerhalt, nur rechnerisch sicher oder möglich. Keine erfundenen Wahrscheinlichkeiten.
3. Lokal speichern, zurücksetzen, per Link teilen. Klar als Simulation gekennzeichnet.

## Phase 6 – Europapokal

**T. Daten:** Wettbewerbe von Ligen trennen (`Competition` neben `LeagueId`), damit Ligalogik unverändert bleibt. Champions, Europa und Conference League. Klubs außerhalb der fünf Ligen haben keine Teamseite und sind nicht verlinkt.

**U. Oberfläche**
1. Seite je Wettbewerb: Spiele, Ligaphase mit Zonen (Achtelfinale, Playoffs, ausgeschieden), K.-o.-Baum nach dem Vorbild von `BracketBoard.tsx`, sobald Paarungen vorliegen.
2. Europapokalspiele auf Heute-, Team- und Favoritenseite. Die Ligaform bleibt davon getrennt.

## Phase 7 – Teams und Spieler

**V. Team:** nächstes Spiel mit Countdown, Heim- und Auswärtsbilanz, Platzierungsverlauf, Vergleich mit der Vorsaison, Kader mit Filtern. Die Kachel „Beste Stärke“ entfällt, weil sie nur das Torverhältnis prüft.

**W. Spieler**
1. Spielprotokoll aus `gamelog`: Tore, Vorlagen, Schüsse je Spiel, Klick öffnet das Spiel.
2. Form aus den letzten fünf Einsätzen, Formel per Info-Knopf einsehbar.
3. Spielerliste: Filter nach Liga, Klub und Mindesteinsätzen, dazu Listenansicht. Hinweis, dass sie nur die Bestenlisten der Ligen umfasst.
4. Vergleich: bis zu vier Spieler, zusätzlich Teamvergleich.

## Phase 8 – Feinschliff und Abschluss

**X. UI und Bedienung**
1. Skelette in echter Seitenform statt Spinner auf Team- und Spielerseiten, kein Springen beim Nachladen.
2. Größere Ruhe: weniger Karten in Karten, eine klare Hauptzahl je Bereich, einheitliche Abstände nach `docs/design-system.md`.
3. Dark, Light und System als Modus (heute immer Dark als Start), kompakte Ansicht wählbar.
4. Tastatur, Kontrast, 44-px-Ziele, Screenreader. Farbe nie als einziges Signal.

**Y. Qualität**
1. Größe des gespeicherten Caches messen. Fünf komplette Spielpläne könnten das `localStorage`-Limit erreichen; dann IndexedDB nutzen oder Spielpläne nicht speichern.
2. Startlast höchstens 150 KB gzip (heute 141). Match-Center, Rechner und Diagramme laden erst bei Bedarf.
3. Tests für `buildTable`, Zeitlogik, Polling, Match-Center und Rechner.

**Z. Abschluss**
1. README, Design-System, Proxy-Spezifikation und QA-Bericht aktualisieren, Code-Review.
2. Hosting zuletzt: Hostinger-Upload nach `docs/deploy-hostinger.md`, PHP-Proxy dort erstmals unter echten Bedingungen prüfen, danach Lighthouse mobil.

---

## Reihenfolge und Arbeitsweise
- Phasen 1 und 2 zuerst, alles Weitere baut darauf auf. Danach 3 und 4 (größter sichtbarer Gewinn), dann 5 bis 8.
- Nach jeder Phase: Prüfungen grün, Browser-Check, `## Fortschritt` aktualisiert, kurze Abnahme durch dich.
- Commits auf `develop` nur mit deinem Okay. Ein Push dorthin löst automatisch ein Release aus.

**Nicht enthalten:** Tippspiel, Push-Meldungen, nationale Pokale, Benutzerkonten, xG und Spielminuten (keine geprüfte freie Quelle).

## Kritische Dateien
- Daten: `src/services/espn/{league,liveScores,schemas,players,endpoints}.ts`, `src/services/net/liveClient.ts`, `src/services/{types,queryKeys,footballDataOrg}.ts`
- Logik: `src/lib/{season,matchweeks,tableZones,dataInvariants,player-ratings}.ts`, neu `src/lib/buildTable.ts`
- Abfragen: `src/hooks/queries/{football,liveScores}.ts`, `src/app/queryClient.ts`
- Seiten: `src/pages/{LeagueDashboard,LiveScoresPage,TeamDetail,PlayerDetail}.tsx`, neu `TodayPage.tsx` und `MatchDetail.tsx`
- Navigation: `src/app/{router.tsx,navigation.ts,routeMeta.ts,routeModules.ts}`, `MobileTabBar.tsx`, `vite.config.ts`
- Proxy: `proxy/{rules.json,SPEC.md,live-proxy.mjs}`, `deploy/hostinger/api/live.php`

**Wiederverwenden:** `cascade`, `formFromMatches`, `withRecentForm`, `createPromiseCache`, `AssetImage`, `EmptyState`/`ErrorState`, `DataSourceBadge`, `chartTheme.ts`, `useNow`, `usePrefetchOnIntent`.

## Risiken
- **ESPN ist inoffiziell** und kann sich ändern: Zod-Prüfung, Fallback-Quellen, `verify:data` vor jedem Phasenabschluss.
- **Live-Verhalten** ließ sich heute nicht prüfen, weil kein Spiel lief. Erster Test: 26.12.2026 mit sieben Premier-League-Spielen. Dabei klären, ob ESPN laufende Spiele schon in die Tabelle einrechnet.
- **Mehr Anfragen:** Die Heute-Seite braucht bis zu acht Abfragen je Aktualisierung (fünf Ligen, drei Europapokale), bei 15 Sek. also 32 pro Minute. Das Proxy-Limit liegt bei 240. Spielfreie Wettbewerbe werden nicht gepollt.

## Verifikation
1. **Je Phase, parallel:** `npm run lint`, `npx tsc -b`, `npm test`, `npm run test:proxy`; danach `npm run build`. Der PHP-Proxy läuft im CI-Job, lokal fehlt PHP.
2. **Daten:** `npm run verify:data` ohne unerklärte Abweichung. Stichprobe von drei Klubs je Liga gegen die offizielle Ligaseite.
3. **Regel-Test:** `buildTable` ergibt für alle fünf Ligen die Feed-Tabelle, dazu die Endtabellen 2025/26.
4. **Browser** (`dev-all`): 375, 768 und 1440 px, hell und dunkel, DE und EN, Konsole fehlerfrei. Offene Termine zeigen keine Uhrzeit.
5. **Live-Test am Spieltag:** Tor erscheint höchstens 30 Sek. nach dem ESPN-Feed, überall mit demselben Stand. Nach Abpfiff aktualisiert sich die Tabelle ohne Neuladen, sobald ESPN sie liefert.
6. **Störungstest:** Proxy stoppen und eine Liga blockieren. Die App zeigt den letzten Stand mit richtigem Alter und nennt den Ausfall.

## Fortschritt

### Phase 1 – Richtige Daten (22.12.2026): abgeschlossen

- **A** Plan angelegt. Echte, gekürzte ESPN-Payloads liegen in `src/test/payloads/espn/`. Ein verlegtes Spiel gab es in keiner der beiden Saisons, dafür ein abgebrochenes (Nantes – Toulouse).
- **B** `timeValid` → „offen“ statt Uhrzeit; „(ET)“/„(E)“ an Torschützen; Team-Ergebnisse getrennt in nächste Spiele, Ergebnisse, verlegt/abgesagt/abgebrochen; Gruppierung nach lokalem Tag; fehlende Tabellenspalten sind ein Fehler; Restenglisch in Tabelle, Legende und Statistik übersetzt.
- **C** Spieltagsnummern von football-data.org, zugeordnet über Heim- und Auswärtsklub (jede Paarung gibt es je Saison genau einmal, das Datum ist dafür nicht nötig). `src/lib/{clubMatching,matchdays,matchweeks}.ts`.
- **D** Zonen aus dem ESPN-Feld `note`, Fallback je Liga; Punktabzüge als Fußnote.
- **E** `src/lib/buildTable.ts`, Hinweis bei Abweichung zwischen Tabelle und Ergebnissen, `verify:data` mit OpenLigaDB, Selbstberechnung, Torereignissen, Spieltagen und offenen Terminen.

**Abweichung vom Plan:** Fünf deutsche Klubs (u. a. FC Bayern München, 1. FC Köln) tragen ihren offiziellen Namen in beiden Sprachen, nicht nur in DE. So stimmen Suche, Favoriten und Tabelle ohne Umschalten überein.

**Geprüft:**
- `verify:data` am 22.12.2026: 5/5 Ligen ohne Abweichung, alle Spiele mit Spieltag.
- `buildTable` ergibt für alle fünf Ligen die Feed-Tabelle, auch die Endtabellen 2025/26.
- Lint, Typprüfung, Tests, Proxy-Vertragstest und Build.
- Browser mit echten Daten: Bundesliga und La Liga bei 375, 768 und 1440 px, hell und dunkel, DE und EN; Teamseite und Live-Ticker bei 375 px. Dabei behoben: Datumstexte blieben nach dem Sprachwechsel in der alten Sprache, die Form-Spalte war bei 1440 px abgeschnitten, die Legende erklärte falsche Kürzel.

**Offen:**
- Live-Verhalten: erst mit laufenden Spielen prüfbar (ab 26.12.2026).
- Tiebreak-Regeln: nur über Sekundärquellen und den Vergleich mit den Feed-Tabellen bestätigt, nicht am Originaltext der Ligen.
- Stichprobe gegen die offiziellen Ligaseiten: noch nicht gemacht.
- Zwischen 768 und etwa 1100 px muss man die Tabelle für die Form-Spalte seitlich scrollen (bestand schon vorher) → Phase 5, Schritt Q.
- PHP-Proxy: unverändert in dieser Phase, lokal nicht testbar.

### Phase 2 – Aktualität (22.12.2026): abgeschlossen

- **F** Beide Proxys senden `x-proxy-fetched-at`, das Datenalter zählt ab dem Abruf beim Anbieter. Ein gemeinsames Element `components/shared/Freshness.tsx` (Alter, Quelle, Aktualisieren) auf Liga, Live, Team, Spieler und beiden Explorern.
- **G** `LiveMatch` entfällt. Ein Mapper (`services/espn/mapMatch.ts`) und eine Tagesabfrage je Liga (`services/espn/scores.ts`); `mergeScores` legt die Stände von heute über den Spielplan. Eigene Proxy-Regel: Tagesabfrage 10 Sek., Monatsabfrage weiter 10 Min.
- **H** Intervalle wie geplant (`lib/liveScores.ts`). Fehlt ein Ergebnis in der Tabelle, wird sie an den Caches vorbei sofort und dann jede Minute neu geladen, höchstens 20-mal. Neuladen bei Rückkehr zum Tab oder ins Netz, Offline-Hinweis, ausgefallene Ligen werden genannt.
- **I** `lib/liveTable.ts`: Umschalter „Live“/„Offiziell“, Pfeile, gleitende Zeilen.

**Abweichungen vom Plan:**
- Die Live-Tabelle wird vollständig aus den Ergebnissen berechnet statt auf die offizielle aufaddiert. So zählt jedes Spiel genau einmal, egal ob ESPN laufende Spiele schon einrechnet. Erklären die Ergebnisse die offizielle Tabelle nicht, erscheint nur die offizielle.
- Nach dem Abpfiff bleibt die Live-Tabelle, bis die offizielle nachgezogen hat.
- Proxy-Cache für ESPN-Tabellen 60 statt 300 Sek., für Bestenlisten 300 statt 900 Sek.; sonst käme das Neuladen nach dem Abpfiff aus dem Cache.
- Ohne Spiele zeigt die Live-Seite „Zuletzt gespielt“ mit Datum (bis zur Heute-Seite in Phase 3).

**Geprüft:**
- Lint, Typprüfung, 137 Tests, Proxy-Vertragstest (auch mit echtem Abruf), Build; `verify:data` in allen fünf Ligen ohne Abweichung.
- Browser mit einem **simulierten** laufenden Bundesliga-Spiel (veränderte Antworten nur in der Seite): Stand gleich auf Liga- und Live-Seite, Abfrage alle 15 Sek., Zeilen gleiten, Tabelle lädt nach dem Abpfiff neu. Dazu Offline-Hinweis und eine blockierte Liga.

**Offen:**
- Echte Live-Spiele: ab 26.12.2026 prüfen (Verzögerung, Halbzeit-Anzeige, ob ESPN laufende Spiele in die Tabelle einrechnet).
- PHP-Proxy: Kopfzeile ergänzt, lokal nicht testbar; der Vertragstest läuft im CI.

### Phase 3 – Heute-Seite und Navigation (23.12.2026): abgeschlossen

- **J** Startseite `/` (`pages/TodayPage.tsx`, `components/today/`, `lib/today.ts`): Datumsleiste und Kalender, Favoriten → laufende Spiele → Ligen (einklappbar), Filter mit Anzahl, Torschützen und Rote Karten, neue Tore leuchten 8 Sek. und werden angesagt. Spielfreie Tage zeigen den nächsten Spieltag mit Countdown. `/live` leitet auf den Live-Filter um, der Daten-Preload lädt die Tagesabfragen vor.
- **K** Mobile Leiste Heute, Liga, Favoriten, Suche, Mehr. Ligawechsel oben auf der Ligaseite, am Handy auch per Wischen. Filter, Sortierung, Tabs und Spieltag stehen in der URL (`hooks/useUrlState.ts`). Die Suche zeigt ohne Eingabe zuletzt Geöffnetes und Favoriten.
- **L** Einladung zur Klubauswahl beim ersten Besuch, Seite `/favorites` mit Platz, Form, nächstem Spiel und letztem Ergebnis, Reihenfolge änderbar. Ein Stern (`FavoriteStar`) an Tabelle, Spiel, Spieler und Team ersetzt das Herz.

**Abweichungen vom Plan:**
- ESPN lehnt Abfragen über einen Datumsbereich ab (HTTP 400). Der nächste Spieltag kommt aus den Monatsabfragen: erst der laufende Monat, weitere (höchstens drei) nur bei Bedarf.
- Kurz nach Mitternacht (bis 3 Uhr) zeigt die Heute-Seite auch noch laufende Spiele des Vortags.
- Beendete Spiele haben keinen Stern mehr. Gemerkte Spiele verschwinden drei Tage nach dem Anpfiff, sobald die Favoriten-Seite geöffnet wird; verlegte bleiben.
- Zwischen 1280 und 1440 px zeigt die Ligatabelle keine Tore-Spalte und nur drei Form-Ergebnisse, unter 1024 px keine Form. Dafür passt sie ohne seitliches Scrollen (offener Punkt aus Phase 1).

**Geprüft:**
- Lint, Typprüfung, 217 Tests, Proxy-Vertragstest, Build; `verify:data` in allen fünf Ligen ohne Abweichung.
- Zwei Durchgänge mit unabhängigen Prüf-Agenten; die bestätigten Befunde sind behoben.
- Browser: Heute, Liga, Favoriten und Klubauswahl bei 375 px, Heute, Liga und Spieler-Explorer bei 768 px, Heute und Liga bei 1280 px, dazu hell, dunkel und Englisch in Stichproben. „Zurück“ stellt Tag und Filter wieder her. Simuliertes Bundesliga-Spiel: Tor nach 12,5 Sek. sichtbar, hervorgehoben und angesagt.

**Offen:**
- Echte Live-Spiele: ab 26.12.2026 prüfen.
- Wischen nur mit simulierten Berührungen geprüft, nicht auf einem echten Handy; Screenreader ebenfalls nicht.
- Startlast nach dem Umbau noch nicht gegen das Ziel von 150 KB gemessen → Phase 8, Schritt Y.
- Bei neuem Verbindungsaufbau zu ESPN dauerte ein Tag teils rund 4 Sek., danach etwa 0,5 Sek.

### Phase 4 – Match-Center (24.12.2026): abgeschlossen

- **M** Datenschicht für ein einzelnes Spiel: `services/espn/match.ts`, `hooks/queries/match.ts`, `lib/{formation,tableImpact,matchPath}.ts`, Route und Proxy-Regel.
- **N** `pages/MatchDetail.tsx` und `components/match/`: Kopf mit Stand, Minute, Torschützen, Ort und Zuschauern, beim Scrollen kompakt sichtbar. Tabs Verlauf, Aufstellung (Spielfeld mit Formation und Wechseln), Statistik (Vergleichsbalken) und Tabelle.
- **O** Vor dem Spiel Countdown, Form und bisherige Duelle; während des Spiels gleiten Ereignisse ein und Tore werden angesagt; danach Endstand und Auswirkung auf die Tabelle. Fehlende Bereiche sagen das.
- **P** Jede Spielzeile führt über `MatchLink` zum Spiel. „Spiel des Tages“ nach Regeln (`lib/featuredMatch.ts`), Spiel teilen und als `.ics` speichern (`lib/calendar.ts`).

**Abweichung vom Plan:** `react-router-dom` ist auf Version 7 angehoben, weil `npm audit` Lücken in Version 6 meldete.

**Geprüft:** Lint, Typprüfung, Tests, Proxy-Vertragstest, Build. Browser mit echten beendeten und kommenden Spielen bei 375, 768 und 1440 px, hell und dunkel, DE und EN. **Simuliertes** laufendes Spiel: Tor nach rund 11 Sek. sichtbar und angesagt.

**Offen:** echtes laufendes Spiel (ab 26.12.2026), `verify:data` (siehe Phase 5).

### Phase 5 – Liga-Dashboard interaktiv (24.12.2026): abgeschlossen

- **Q** Tabs Übersicht, Spiele, Tabelle, Statistik. Umschalter Gesamt, Heim, Auswärts, Letzte 5, Hin- und Rückrunde (`lib/tableScopes.ts`). Zeilen klappen auf (letzte fünf, nächste drei Spiele), Form-Punkte führen zum Spiel. Die doppelten Kennzahl-Kacheln sind entfallen.
- **R** Saison-Zeitreise (`lib/seasonJourney.ts`): Regler, Abspielen, Pfeiltasten, Platzierungsverlauf mit bis zu fünf Klubs. Nachholspiele zählen ab ihrem echten Datum.
- **S** Tabellenrechner (`lib/simulation.ts`): Schnellwahl oder genaues Ergebnis, „Was braucht mein Klub?“ nur rechnerisch, lokal gespeichert und per Link teilbar.

**Mitbehoben:** Die Formtabelle war nicht nach Formpunkten sortiert, die Torjägerliste zeigte kaputte Flaggen.

**Geprüft:** Lint, Typprüfung, 279 Tests, Proxy-Vertragstest, Build (Startlast rund 148 KB gzip). Browser: alle Ansichten bei 375, 768 und 1440 px in Stichproben, hell und dunkel, DE und EN, ohne seitliches Scrollen.

**Offen:**
- *(erledigt in Phase 9)* `verify:data` lief nicht durch: football-data.org antwortet ohne API-Schlüssel mit 403 und 429, und in dieser Kopie des Projekts gibt es keinen Schlüssel. Vor dem Release nachholen.
- *(erledigt in Phase 9)* Hin- und Rückrunde sowie Spieltagsnummern brauchen denselben Schlüssel. Ohne ihn blendet die App diese Umschalter aus; im Browser sind sie deshalb nicht geprüft, nur in Tests.

### Phase 6 – Europapokal (24.12.2026): abgeschlossen

- **T** `Competition` steht neben `LeagueId`: Ein Spiel gehört zu einer Liga oder einem Pokal (`CompetitionId`), `getLeague` nimmt nur echte Ligen an. Katalog in `lib/competitions.ts`, Laden in `services/espn/cups.ts`, Logik in `lib/cups.ts`, Abfragen in `hooks/queries/cups.ts`. Klubs ohne Liga (`Club.leagueId` fehlt) sind nirgends verlinkt.
- **U** Seite je Wettbewerb (`pages/CupPage.tsx`, `components/cup/`): Spiele nach Spieltag und Runde, Ligaphase mit Zonen, K.-o.-Baum mit Hin- und Rückspiel, Gesamtstand und Elfmeterschießen. Europapokalspiele auf Heute-, Team- und Favoritenseite und im Match-Center (mit Verlängerung). Die Ligaform enthält sie nicht.

**Abweichungen vom Plan:**
- Der Feed kennt keine Spieltagsnummern im Pokal. Sie werden gezählt: Jeder Klub spielt je Spieltag genau einmal. Für 2025/26 ergibt das 8 Spieltage mit je 18 Spielen.
- Die Tabelle der Ligaphase wird während der Spiele nicht mitgerechnet, sondern nach dem Abpfiff jede Minute neu geladen, bis das Ergebnis enthalten ist.
- Die Seitenleiste ist dichter, damit der Europapokal ohne Scrollen sichtbar ist.

**Geprüft:** Lint, Typprüfung, 295 Tests, Proxy-Vertragstest, Build (Startlast rund 149 KB gzip). Logik gegen alle 189 Champions-League-Spiele 2025/26. Browser mit echten Daten bei 375, 768 und 1440 px, hell und dunkel, Stichprobe EN. K.-o.-Baum mit den Spielen der Vorsaison. **Simuliertes** laufendes Rückspiel: Tor nach rund 15 Sek. sichtbar und angesagt, Gesamtstand mitgezählt.

**Offen:** echte Pokalspiele (ab 19.01.2027) und die K.-o.-Paarungen dieser Saison, sobald sie im Feed stehen.

### Phase 7 – Klubs und Spieler (24.12.2026): abgeschlossen

- **V** Teamseite: nächstes Spiel (auch Europapokal) mit Countdown, Heim- und Auswärtsbilanz, Vergleich mit der Vorsaison, Platzierungsverlauf, Kader mit Positionsfilter und Sortierung auch am Handy.
- **W** Spielerseite: Liste „Spiel für Spiel“ und Form aus den letzten fünf Einsätzen. Die Formel steht in `lib/playerForm.ts` und auf der Seite. Torhüter sehen Paraden, Spiele zu null und Siege statt Tore und Radar.
- Vergleich für bis zu vier Spieler oder Klubs, auch aus verschiedenen Ligen, per Link teilbar. Spieler-Explorer mit Klub- und Einsatzfilter, Karten oder Liste.

**Abweichungen vom Plan:**
- Das Spielprotokoll des Feeds nennt auch Spiele auf der Bank. Zeilen ohne jede Aktion prüft die App deshalb gegen den Aufstellungseintrag; dafür ist `sports.core.api.espn.com` neu im Proxy erlaubt. Stichprobe (Bayern, Manchester City): 53 von 59 Spielern stimmen genau mit den Saisoneinsätzen überein, bei 6 hat der Feed Lücken.
- Der Vorsaisonvergleich zählt nach gleich vielen Spielen, nicht gegen den Endstand.
- Die Form steht nicht mehr in der Kaderliste: Sie bräuchte eine Abfrage je Spieler.

### Phase 8 – Feinschliff (24.12.2026): fertig bis auf Hosting und Live-Prüfungen

- **X** Platzhalter in Seitenform auf Team- und Spielerseiten, auch während der Seitencode lädt (Layoutsprung im Test höchstens 0,008). Die Spielerseite zeigt sechs Kennzahlen statt dreier Kachelblöcke; Ergebnislisten sind Zeilen statt Karten in Karten. Modus System, Hell oder Dunkel (Standard: System) und kompakte Ansicht. Knöpfe und Tabs sind mindestens 44 px hoch.
- **Y** Gespeicherter Cache mit allen fünf Ligen, Pokalen, zwei Klubs und einem Spieler: 1,85 Mio. Zeichen, das Limit liegt bei rund 5 Mio. IndexedDB ist nicht nötig; falls es doch eng wird, fallen die ältesten Einträge weg. Startlast rund 138 KB gzip, weil die englischen Texte erst bei Bedarf laden.
- **Mitbehoben:** unlesbarer Vergleichen-Knopf auf der Klubseite im hellen Modus, leere Avatare bei weißen Klubfarben, englische Ländernamen und Dezimalpunkte im deutschen Text, abgeschnittene Radar-Beschriftung, seitlicher Überlauf im Spieler-Explorer.

**Code-Review:** 15 Funde, alle behoben. Die wichtigsten:
- Der PHP-Proxy ließ sich mit `..` im Pfad aus den erlaubten Pfaden herausführen. Beide Proxys lehnen das jetzt ab.
- Nach einem Pokalspiel lädt die Tabelle nach, bis das Ergebnis enthalten ist; nach Mitternacht laden Pokaldaten neu.
- Ein gestörter Spielplan steht auf der Klubseite als Fehler mit „Erneut versuchen“, nicht als „kein Spiel“.
- Unlesbare Monate im Feed und fehlende WM-Gruppen gelten als Fehler, statt still zu fehlen. Ersatzspiele von football-data.org tragen die ESPN-Klub-IDs.
- `deploy.yml` baut GitHub Pages jetzt wie `release.yml` mit Proxy-Adresse und `404.html`.

**Geprüft (Phasen 7 und 8):** Lint, Typprüfung, 320 Tests, Proxy-Vertragstest (Node), Build. Browser mit echten Daten bei 375, 768 und 1440 px, hell und dunkel, Stichproben EN und kompakt.

**Offen:**
- Echte Pokalspiele ab 19.01.2027.
- Echtes Handy, Screenreader, Hostinger-Upload mit PHP-Proxy und Lighthouse mobil.

### Phase 9 – Freie Quellen ohne Schlüssel (26.12.2026): abgeschlossen

Vorgabe: Die Seite soll mit freien Quellen und ohne API-Schlüssel laufen.

**Befund:** Ohne Proxy lud die App gar nichts, auch die Version auf GitHub Pages war leer. `site.api.espn.com` erlaubt keine Abrufe aus dem Browser einer anderen Seite. `site.web.api.espn.com` liefert dieselben Daten und erlaubt sie, nur die Klubliste `/teams` nicht.

- **ESPN direkt:** Die App fragt die Quellen selbst. Klubs kommen aus der Tabelle. Der Proxy ist nur noch ein optionaler Zwischenspeicher (`npm run dev:all`, Hostinger).
- **WM 2026 von ESPN** (`services/worldCup/espnProvider.ts`) statt football-data.org. Neu auf der Spielseite: Verlauf, Aufstellungen, Statistik, Stadion. Der Turnierbaum stellt die Spiele nebeneinander, deren Sieger sich treffen.
- **Spieltage und Klubfarben** liegen in `src/data/`, erzeugt mit `npm run update:season` aus OpenLigaDB, TheSportsDB und ESPN. Einmal je Saison ausführen; bis dahin heißen die Runden nach ihrem Datum.
- **football-data.org ist entfernt**, samt Schlüssel, Kontingent im Proxy und Kaskade. Für die Bundesliga-Tabelle springt weiter OpenLigaDB ein.
- **Trainer entfallen:** ESPN nennt Trainer, die seit Jahren weg sind, und keine freie Quelle ist aktuell. Das Stadion kommt aus den Heimspielen.
- `verify:data` vergleicht jetzt mit OpenLigaDB (Bundesliga, alle Ergebnisse) und TheSportsDB (Spitze der anderen Ligen).

**Bilder und Diagramme (Nutzerwunsch vom 26.12.2026):**
- **Spielerfotos** stehen in `src/data/playerPhotos/` (`npm run update:photos`), zugeordnet über die ESPN-Nummer oder Geburtstag plus Name. Rund zwei Drittel aller Spieler mit Einsätzen haben eins, vorher waren es 4 %. Für die übrigen gibt es kein freies Foto, das sich sicher zuordnen lässt. Alle Stellen nutzen `PlayerPhoto`; ohne Foto steht dort ein Bild mit Initialen in der Klubfarbe.
- **Wappen:** kleine Fassung statt 500 px (bis zu 80 % leichter). Tottenham und Juventus sind im dunklen Modus weiß, im Klubkopf steht das Wappen auf heller Fläche.
- **Diagramme:** ein gemeinsames Hinweisfenster mit Farbpunkt, lesbare Legenden, keine abgeschnittenen Achsenwerte und Radar-Beschriftungen, gerade statt geglätteter Linien.
- **Mitbehoben:** Überlauf der Spielerseite am Handy, abgeschnittene Namen in den Bestenlisten, schmale Torschützen auf der Heute-Seite, unsichtbare Farbpunkte weißer Klubs, dunkle Ligafarben auf der Galaxy-Karte.

**Live-Fund:** Zwischen Bekanntgabe der Aufstellung und Anpfiff schickt ESPN Einwechslungen als Objekt. Damit fielen vor jedem Spiel alle Details aus. Behoben; ein unlesbarer Teil der Antwort reißt außerdem nicht mehr die ganze Spielseite mit.

**Geprüft:** Lint, Typprüfung, 327 Tests, Proxy-Vertragstest mit Netz, Build für GitHub Pages ohne Proxy. `verify:data`: keine Abweichung in allen fünf Ligen. 1782 Bilder auf 58 Seiten ohne Ausfall. Echtes Livespiel Hull–Liverpool (26.12.2026) ohne Proxy: Anpfiff, Minute, Aufstellungen, Statistik und Wirkung auf die Tabelle. Das 0:1 stand 11 Sekunden nach ESPN auf der öffentlichen Seite.
