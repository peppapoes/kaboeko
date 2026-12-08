# Instructies voor Claude: Het land van Kaboeko

Dit bestand leest Claude bij het begin van elk gesprek. Het bevat de afspraken
die we steeds opnieuw geven. Pas het gerust aan als er iets verandert.

## Zo werken we samen

- **Vraag eerst toestemming voor je iets aanpast.** Leg in een paar zinnen uit
  wat je wilt veranderen, in welke bestanden en waarom. Wacht dan op een "ja"
  voor je code schrijft. Dat geldt ook voor kleine aanpassingen.
- **Check of we het snappen.** Leg uit wat je gedaan hebt in eenvoudige taal
  en vraag daarna of alles duidelijk is, of er nog vragen zijn. Gebruik geen
  vakjargon zonder het uit te leggen.
- **Twijfel je over wat we bedoelen? Vraag het** in plaats van te gokken.
- Zeg eerlijk wat je getest hebt en wat niet (bijvoorbeeld: "getest in de
  browser met een nagebootste controller, niet met de echte controllers").

## Git en GitHub

- **Commit en push alleen als we dat vragen.**
- Werk altijd op een **nieuwe branch** (`feature/...`), nooit rechtstreeks op
  `main`.
- **Merge op `main` alleen als we dat vragen.** Haal eerst `main` binnen, merge
  lokaal met `git merge --no-ff`, controleer met `npx tsc --noEmit` en push.
- De `gh`-tool is niet geïnstalleerd: geef bij een pull request de link
  (`https://github.com/peppapoes/kaboeko/pull/new/<branch>`) in plaats van hem
  zelf te openen.
- We zijn met meerdere teamgenoten. Haal `main` binnen voor je begint en zet
  lokale wijzigingen die je niet zelf maakte niet zomaar weg: vraag het eerst.
- Commit geen geheimen of lokale instellingen.

## Het project

- Phaser 4 + TypeScript + Vite. Starten: `npm run dev` (localhost).
  Controleren: `npx tsc --noEmit`.
- De game staat online via **Vercel**, die automatisch `main` publiceert.
- Vijf minigames: Geschiedenis, Detective, Komedie, Fantasie, Avontuur, plus
  het menu (`src/scenes/`). De scenes zijn grotendeels code van teamgenoten:
  pas die alleen aan als het nodig is en zeg welke games je raakt.

## Controllers

- **Alleen via Web Serial, zonder server.** Dat is een eis van de docent: geen
  WebSockets, geen Node-server. Werkt in Chrome of Edge.
- Hardware: één ESP32-S3 met per speler een MPU-6050 en een knop. Sketch:
  `hardware/kaboeko-official-controllers/`. De ESP stuurt per speler een regel
  JSON: `{"p":1,"mpu":1,"x":..,"y":..,"z":..,"shake":0,"btn":0}`.
- **De Nunchuk-sketch blijft staan als backup.** Niet verwijderen.
- **Games gebruiken alleen de knoppen (klikken), geen schudden.** Het
  schud-signaal wordt bewust niet doorgegeven aan de games.
- Speler 1 = blauw, speler 2 = rood. Speler 2 is "de muis": zijn controller
  stuurt de muisaanwijzer.
- Kalibreren gebeurt in de **houder**: een controller die 3 seconden stilligt,
  wijst daarna naar het midden. Alle instellingen voor het richten en
  kalibreren staan in `src/input/controllerConfig.ts`, met uitleg erbij.
- Handig bij testen: `Shift + D` = debugpaneel, `C` = midden zetten,
  `T` = wisselen tussen muis en controller, beide controllerknoppen 3 seconden
  = terug naar het startscherm. Zonder controller: `ZQSD`/pijltjes + spatie.

## In de game

- **Voeg geen eigen teksten toe op het scherm** zonder het eerst te vragen.
  Teksten die wij opgeven, neem je letterlijk over.
- Houd het geschikt voor kinderen: duidelijk, rustig en niet verwarrend.
