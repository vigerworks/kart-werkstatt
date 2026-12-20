# Kart-Werkstatt

Ein Kart-Rennspiel für den Browser, ähnlich Mario Kart, mit eigenem **Strecken-Editor**, **Garage** (Kart bauen) und **Fahrer-Editor**. Läuft als installierbare Web-App (PWA) auf Chromebook und Laptop, auch offline.

**Spielen:** https://vigerworks.github.io/kart-werkstatt/

## Als App installieren

1. Die Seite oben in Chrome oder Edge öffnen.
2. Im Hauptmenü auf **„Als App installieren“** klicken – oder rechts in der Adressleiste auf das Installieren-Symbol.
3. Danach startet die Kart-Werkstatt wie eine normale App (Chromebook: im Launcher, Windows: im Startmenü).

Nach dem ersten Start funktioniert das Spiel auch ohne Internet. Gibt es eine neue Version, erscheint unten der Hinweis „Neue Version ist da – jetzt neu laden“.

## Auf dem Handy

Die Seite im Handy-Browser (Chrome) öffnen, „Als App installieren“ antippen und das Handy **quer** halten. Auf Touch-Geräten erscheinen automatisch Tasten: links lenken, rechts **Gas**, **Bremse** und **Drift**; das Item-Feld unten in der Mitte antippen, um ein Item zu benutzen. Über **Pause** lassen sich Lenken durch Neigen, Vibration und die Übersichtskarte einstellen. Im Strecken-Editor: **lange drücken** löscht, **zwei Finger** zoomen und verschieben.

## Steuerung (Tastatur)

| Taste | Aktion |
|---|---|
| W / ↑ | Gas |
| S / ↓ | Bremse / rückwärts |
| A D / ← → | Lenken |
| Shift / Leertaste | Hüpfen und Driften (loslassen = Mini-Turbo); in der Luft: Trick |
| E | Item benutzen (S + E: Bowlingkugel nach hinten) |
| C | Kamera nah / weit |
| R | Zurück auf die Strecke (passiert nach 3 s neben der Strecke auch automatisch) |
| M | Übersichtskarte ein / aus |
| H | Hilfe ein / aus |
| Esc | Zurück |

## Was drin ist

- **Grand Prix** mit Blüten-Cup, Donner-Cup und eigenem Cup (Punkte, Siegerehrung, Pokale)
- **Einzelrennen** gegen 3, 5 oder 7 Computer-Gegner (Leicht / Mittel / Schwer)
- **Zeitfahren** mit Rekorden und Geister-Kart
- **Items:** Turbo, 3× Turbo, Bananenschale, Bowlingkugel, Lenkrakete, Schutzblase
- **Landschaft:** flach, hügelig oder bergig; Straßen mit Höhen, Steigungen, Kuppensprüngen, Steilkurven und Brücken; Gelände-Pinsel (Hügel, Senke, Glätten) und Seen
- **Brücken im Editor:** Punkt anklicken → „Brücke bis zum nächsten Punkt“; kreuzt sich die Strecke, baut „Brücke bauen“ sie automatisch. Über tiefem Wasser wird die Straße selbst zur Brücke, über flachem zum Damm
- **Strecken-Editor:** Punkte ziehen, Straßenbreite und -höhe, Boost-Felder, Item-Boxen, Rampen, Bäume, Hütchen, Felsen, Trampoline, Portal-Paare, Eis, Schlamm, Drehkreisel, Pendelhammer, Münzen, Rundenzahl, Teilen-Code
- **Garage:** 9 Karosserien (u. a. Badewanne, Hotdog, Ufo, Einkaufswagen, Raketenschlitten), 6 Radarten, Spoiler, Aufsätze, Farben – die Teile bestimmen die Fahrwerte
- **Fahrer:** 7 Köpfe (u. a. Roboter, Alien, Kürbis, Fischglas-Helm), Kopfbedeckung, Ohren & Hörner, 8 Augen, 7 Münder, Rücken (Flügel, Umhang, Jetpack, Panzer), Farben, Größe
- **Freischaltungen** durch Siege und Pokale

## Spielstand

Alles wird im Browser bzw. in der App gespeichert. Mit **„Spielstand sichern“** im Hauptmenü lädst du eine Datei herunter, mit **„Spielstand laden“** spielst du sie wieder ein – so lässt sich der Stand auch zwischen Laptop und Chromebook übertragen. Einzelne Strecken, Karts und Fahrer kann man außerdem per **Teilen-Code** weitergeben.

## Technik

- Reines HTML/CSS/JavaScript (ES-Module), kein Build-Schritt
- 3D mit [three.js](https://threejs.org) r160 (MIT-Lizenz, liegt in `vendor/`)
- Schrift Baloo 2 (SIL Open Font License, liegt in `fonts/`)
- `sw.js` speichert alle Dateien für den Offline-Betrieb – **bei jeder Änderung die `VERSION` in `sw.js` erhöhen**, sonst sehen installierte Apps das Update nicht.

| Datei | Inhalt |
|---|---|
| `js/main.js` | Menüs, Bildschirme, Grand Prix |
| `js/game.js` | 3D-Szene, Fahrphysik, Kamera, HUD |
| `js/race.js` | Countdown, Runden, Zeiten, Rekorde, Geist |
| `js/ai.js` | Computer-Gegner |
| `js/items.js` | Items, Geschosse, Fallen |
| `js/features.js` | Besondere Streckenteile (Trampolin, Portale, Eis, Schlamm, Kreisel, Hammer, Münzen) |
| `js/track.js` | Streckenberechnung (Breite, Höhe, Steilkurven), Draufsicht |
| `js/terrain.js` | Gelände-Höhengitter, Straßenoberfläche, Seen |
| `js/road.js` | Straße als 3D-Band, Brücken, Pfeiler, Gelände-Mesh |
| `js/editor-track.js` | Strecken-Editor |
| `js/editor-parts.js` | Garage und Fahrer-Editor |
| `js/models.js` | 3D-Modelle für Karts und Fahrer |
| `js/parts.js` | Teile und Fahrwerte |
| `js/progress.js` | Statistik, Pokale, Freischaltungen |
| `js/builtin.js` | Die 8 Pokal-Strecken |
| `js/pwa.js` | Installieren, Updates, Spielstand sichern/laden |
| `js/touch.js` | Handy: Touch-Tasten, Neigen, Vibration, Vollbild |

Lokal testen: im Ordner `python3 -m http.server` starten und `http://localhost:8000` öffnen.
