# Übergabe: Plan 21, Phase 4 (Match-Center)

Stand: 23.12.2026 · Branch `develop` · Plan: [`docs/plans/21-matchday-upgrade.md`](../plans/21-matchday-upgrade.md)

**Kurz:** Phasen 1 bis 3 sind fertig. Von Phase 4 steht nur die Datenschicht (Schritt M). Die Spielseite ist ein Platzhalter („Nicht gefunden“), und keine Spielzeile verlinkt dorthin.

## Prompt für die nächste Session

```text
Übernimm Football Galaxy bei Plan 21, Phase 4 (Match-Center). Antworte auf Deutsch.

Lies zuerst:
1. docs/handoff/2026-12-23-phase-4-match-center.md (Stand, offene Punkte, Stolperstellen)
2. docs/plans/21-matchday-upgrade.md, Abschnitte „Phase 4“ und „Fortschritt“
3. AGENTS.md und docs/design-system.md (besonders 9.12 und 9.13)

Auftrag: Stelle Phase 4 fertig (Schritte N, O und P). Die Datenschicht (Schritt M)
ist vorhanden: Baue auf useMatchCenter, formationRows, tableImpact und matchPath auf,
statt sie neu zu schreiben. Ergänze die fehlenden Tests für currentMatch und
useMatchCenter.

Regeln des Projekts:
- Nur echte Daten, keine Mock-Daten in der App, keine Wettquoten.
- Lade-, Leer- und Fehlerzustände für jeden Bereich; Texte in de.ts und en.ts.
- .env nie öffnen oder ausgeben. Keine Browser-Binaries herunterladen (Playwright).
- Nicht ohne Zustimmung committen oder pushen: Ein Push auf develop löst
  automatisch ein Release aus.

Fertig ist die Phase, wenn Lint, Typprüfung, Tests, Proxy-Vertragstest, Build und
verify:data grün sind, der Browser-Check bei 375, 768 und 1440 px gemacht ist
(hell/dunkel, DE/EN) und „## Fortschritt“ im Plan aktualisiert ist. Halte danach für
die Abnahme an und beginne Phase 5 nicht von selbst.
```

## Was fertig ist (Schritt M)

| Baustein | Datei |
|---|---|
| Spieldetails von ESPN, mit Zod geprüft und gekürzt: Ereignisse, Aufstellungen, Statistik, frühere Duelle, Zuschauer | `src/services/espn/match.ts`, Typ `MatchDetails` in `src/services/types.ts` |
| Abfrage, Aktualisierung nach Spielstand und `useMatchCenter(leagueId, matchId)` für die Seite | `src/hooks/queries/match.ts` |
| Ein Spielstand für alle Seiten (`currentMatch`) | `src/lib/liveScores.ts` |
| Startelf in Reihen vom Tor bis zum Sturm; `null`, wenn Formation und Spieler nicht zusammenpassen | `src/lib/formation.ts` |
| Tabellenplätze beider Klubs vor und nach dem Spiel | `src/lib/tableImpact.ts` |
| Adresse eines Spiels; `undefined` für Spiele aus der Ersatzquelle (`fd-…`) | `src/lib/matchPath.ts` |
| Route `/:leagueId/match/:matchId`, Titel, Vorladen beim Überfahren von Links | `src/app/{router.tsx,routeMeta.ts,routeModules.ts}` |
| Proxy-Regel: ein Spiel bleibt 10 Sek. im Cache | `proxy/rules.json`, `proxy/SPEC.md` |
| Echte Test-Antworten: beendetes und angesetztes Spiel | `src/test/payloads/espn/match-summary*.json` |

`useNewGoals` liegt jetzt in `src/hooks/`, weil Heute-Seite und Match-Center es brauchen. In `de.ts` und `en.ts` markieren `// [page]`, `// [lineup]` und `// [links]` die Stellen für neue Texte; die Marker am Ende entfernen.

## Was offen ist

**N – Seite** (`src/pages/MatchDetail.tsx` ersetzt den Platzhalter)
- [ ] Kopf mit Stand, Minute, Torschützen, Stadion und Zuschauern; bleibt beim Scrollen kompakt sichtbar
- [ ] Tabs Verlauf, Aufstellung, Statistik, Tabelle (Tab in der URL über `useUrlState`)
- [ ] Aufstellung als Spielfeld mit Formation und Wechseln, Spieler anklickbar; Liste, wenn `formationRows` `null` liefert
- [ ] Vergleichsbalken für Ballbesitz, Schüsse, Pässe, Ecken, Fouls

**O – Zustände**
- [ ] Vorher: Countdown, Form beider Teams, bisherige Duelle
- [ ] Live: neue Ereignisse gleiten ein, Tore werden für Screenreader angesagt (`newGoal`)
- [ ] Danach: Endstand und Auswirkung auf die Tabelle
- [ ] Hinweis, wenn ein Bereich fehlt; dazu verlegte, abgesagte und unbekannte Spiele

**P – Verknüpfung**
- [ ] Spielzeilen ins Match-Center führen: `today/MatchList`, `league/MatchweekCard`, `team/ResultsTimeline`, `favorites/{ClubCard,FollowedRows}`
- [ ] „Spiel des Tages“ nach Regeln: live, dann Favorit, dann beste Tabellenplätze. Heute nimmt `LeagueDashboard.tsx` das erste Spiel aus `recentMatches`
- [ ] Teilen und Kalenderdatei (`.ics`); offene Anstoßzeiten (`timeTbd`) dabei beachten

**Tests und Abschluss**
- [ ] Tests für `currentMatch`, `useMatchCenter` und die Seite; beides ist bisher ungetestet und noch nie im Browser gelaufen
- [ ] `verify:data`, Browser-Check, `## Fortschritt`, README, Design-System

**CI**
- [ ] Der CI-Lauf des offenen Pull Requests (`develop`) ist rot, auch schon vor dieser Übergabe: Lint, Typprüfung, Tests und Build sind grün, aber `npm audit` meldet 8 Schwachstellen in Abhängigkeiten (5 hoch, 3 mittel; u. a. `react-router`, `zod`, `postcss`). `npm audit fix` soll laut Ausgabe genügen; danach alles neu testen. Der Release-Workflow prüft das nicht

**Aus früheren Phasen**
- [ ] Echte Live-Spiele prüfen (Premier League am 26.12.2026): Verzögerung, Halbzeit-Anzeige, ob `summary` beim laufenden Spiel Minute und Status wie erwartet liefert
- [ ] Wischen auf einem echten Handy, Screenreader
- [ ] Startlast gegen das Ziel von 150 KB messen (Phase 8); PHP-Proxy läuft nur im CI

Danach folgen Phase 5 (Dashboard), 6 (Europapokal), 7 (Teams und Spieler) und 8 (Feinschliff, Hosting) laut Plan.

## Was wir über die ESPN-Daten wissen

Stichprobe: 47 beendete Spiele aus allen fünf Ligen, Dezember 2026.

- **Vor dem Anpfiff** stehen im Statistikfeld Saisonsummen, keine Spielwerte. `mapSummary` lässt sie weg.
- **Aufstellungen** fehlen vor der Veröffentlichung ganz. Die Positionscodes passten in allen zwölf gesehenen Formationen zu `formationRows`.
- **Eigentore** tragen das Team, das davon profitiert.
- **Zuschauerzahl 0** heißt „noch nicht gemeldet“.
- **Unbekannte Spiele** beantwortet ESPN mit 404 oder 400. Die Liga in der Adresse prüft ESPN nicht, das macht `mapSummary`.
- **`timeValid`** steht hier im `header`, nicht wie im Scoreboard beim Wettbewerb.
- **`meetings`** enthält die letzten Duelle aus mehreren Saisons, nicht nur aus der laufenden.
- **Textticker** gibt es nur auf Englisch, deshalb bleibt er ungenutzt.

## Umgebung

- **Laufwerk D: ist beschädigt** (Windows meldet NTFS-Fehler 55). Betroffen ist im Projekt `node_modules`: Vitest und Vite brechen mit „Invalid or unexpected token“ ab. Das ist kein Fehler im Code. Die Quelldateien stimmten mit Git überein.
- **Intakte Arbeitskopie:** `%USERPROFILE%\football-galaxy-work` (C:). Auf D: vor der Weiterarbeit erst das Laufwerk reparieren und dann `npm ci` ausführen. `.env` liegt nur auf D: und fehlt in der Arbeitskopie; ohne den Schlüssel fehlen die Spieltagsnummern.
- **`npm run test:proxy`** braucht Port 8799. Ist er belegt, meldet der Test „Proxy did not start“. Dann den Proxy mit `PROXY_PORT` auf einem freien Port starten und `node --test proxy/tests/proxy.test.mjs` mit passender `PROXY_URL` ausführen.
- **App starten:** `npm run dev:all`, Port 5173. Der Proxy lässt nur diesen Ursprung zu.
