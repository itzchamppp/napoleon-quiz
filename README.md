# Napoleon-Quiz (Multiplayer-Website)

Quiz mit Lobbys für bis zu 30 Spieler. Es wird **kein Account** benötigt: Wer den Link hat, kann mitspielen.
Der Server verwaltet Lobbys, Timer, Punkte und Rangliste. Er braucht keine zusätzlichen Pakete, nur Node.js ab Version 18.

## Lokal testen
1. Node.js installieren (https://nodejs.org)
2. Im Ordner `node server.js` ausführen
3. http://localhost:3000 im Browser öffnen (mit mehreren Tabs kannst du mehrere Spieler testen)

## Online stellen (kostenlos möglich)
Du brauchst einen Hoster, der Node.js-Server dauerhaft laufen lässt, zum Beispiel Render, Railway oder Fly.io.

Beispiel Render:
1. Ordner in ein GitHub-Repository hochladen
2. Auf render.com „New → Web Service“ wählen und das Repository verbinden
3. Build Command leer lassen, Start Command: `npm start`
4. Nach dem Deploy bekommst du eine Adresse wie `https://napoleon-quiz.onrender.com`

Wichtig:
- Nur **eine** Instanz laufen lassen (der Spielstand liegt im Arbeitsspeicher).
- Kostenlose Tarife schlafen oft nach Inaktivität ein. Öffne die Seite kurz vor dem Spiel, damit der Server wach ist.
- Beim Neustart des Servers gehen laufende Lobbys verloren.

## QR-Code
Mach aus deiner Adresse einen QR-Code, z. B. mit einem beliebigen QR-Generator, und zeige ihn in der Präsentation.

## Dateien
- `server.js`: Server (Lobbys, Timer, Punkte)
- `public/index.html`: Webseite mit Solo- und Multiplayer-Modus
- `package.json`: Startbefehl

## Fragen ändern
Die Fragen stehen oben in `public/index.html` (Array `Q`). Die richtige Antwort steht immer an erster Stelle, die Reihenfolge wird automatisch gemischt.
Ändert sich die Anzahl der Fragen, passe `N` in `server.js` an.
