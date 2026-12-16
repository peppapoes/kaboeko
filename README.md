# Het land van Kaboeko

Bachelorproef 2026-2027, Devine (Howest).
Gemaakt door Naomi Desmet, Femke De Latter en Linde D'Hauwe.

Kaboeko is een spel voor twee kinderen van 8 tot 12 jaar, voor op Boektopia. Ze
spelen samen met twee zelfgebouwde controllers, kiezen een genre, spelen een
kort minigame en krijgen op het einde boekentips uit dat genre.

- **Online:** https://kaboeko.vercel.app
- **Handleiding voor Boektopia** (zonder technische kennis):
  [BOEKTOPIA.md](BOEKTOPIA.md)

## Het spel

| Genre         | Speler 1 (blauw)                     | Speler 2 (rood)                 |
| ------------- | ------------------------------------ | ------------------------------- |
| Geschiedenis  | Schatten opgraven                    | Schatten schoonborstelen        |
| Detective     | Aanwijzingen zoeken met een vergrootglas | Verdachten vangen met een net |
| Humor         | Waterballonnen gooien                | Waterballonnen gooien           |
| Fantasie      | Aanvallen terugkaatsen met een paraplu | Spreuken natekenen met een toverstaf |
| Avontuur      | Water uit de boot scheppen           | De boot besturen                |

Een spel verloopt zo: startscherm → genre kiezen → controllers in de houder
(kalibreren) → uitleg door te doen → minigame → boekentips. De spelers werken
samen en kunnen niet verliezen.

## Het spel starten

### Online

Open https://kaboeko.vercel.app in **Google Chrome** of **Microsoft Edge**.
Vercel publiceert automatisch de branch `main`.

### Met het startbestand (voor Boektopia)

Dubbelklik op `START KABOEKO Windows.bat` of `START KABOEKO Mac.command`. Je
hoeft dan niets in de terminal te typen: het script start het spel en opent het
over het hele scherm. Node.js moet wel geïnstalleerd zijn, en de eerste keer is
er internet nodig. Alle stappen staan in [BOEKTOPIA.md](BOEKTOPIA.md). De
medewerkers van Boektopia hebben daarnaast een aparte handleiding als pdf, met
in hoofdstuk 10 de e-mailadressen van het team.

### Lokaal

Nodig: [Node.js](https://nodejs.org) 20.19+ of 22.12+ (inclusief npm).

```bash
npm install     # één keer, installeert de packages
npm run dev     # start het spel op http://localhost:8080
```

| Commando          | Wat het doet                                          |
| ----------------- | ----------------------------------------------------- |
| `npm run dev`     | Start de ontwikkelserver (herlaadt bij aanpassingen)  |
| `npm run build`   | Controleert de types en maakt een build in `dist/`    |
| `npm run preview` | Toont die build lokaal                                |

## Spelen zonder controllers

Het spel is volledig te testen met een toetsenbord en muis:

- **Speler 1:** `ZQSD`, `WASD` of de pijltjes om te bewegen, `Spatie` of `Enter`
  als knop.
- **Speler 2:** de muis.
- **Kalibratiescherm:** houd `Spatie` (speler 1) en de muisknop (speler 2) even
  ingedrukt. Dat telt als "in de houder leggen".

## Spelen met controllers

1. Steek de controllerbox met USB in de computer.
2. Klik met de echte muis op het **Kaboeko-logo linksonder** (een onzichtbare
   knop) of druk op `Shift + D` en klik rechtsboven op **Connect controller**.
   Kies **USB JTAG/serial debug unit**. Chrome onthoudt dit, per adres
   (localhost en de online versie apart). De knoppen rechtsboven zijn verborgen
   voor de spelers en verschijnen alleen met `Shift + D`.
3. Leg beide controllers 3 seconden stil in de houder. Die stand wordt "wijzen
   naar het midden van het scherm".

Handig bij het testen:

| Toets / knoppen                          | Wat het doet                        |
| ---------------------------------------- | ----------------------------------- |
| `Shift + D`                              | Debugpaneel                         |
| `C`                                      | Huidige richting wordt het midden   |
| `T`                                      | Wisselen tussen muis en controller  |
| `R`                                      | Min/max in het debugpaneel resetten |
| Beide controllerknoppen 3 seconden ingedrukt houden       | Terug naar het startscherm          |

Als er iets mis is met de controllers (kabel los, sensor niet gevonden, knop
klemt, verkeerde browser), pauzeert het spel en verschijnt een foutscherm. Voor
de kinderen staat er alleen wat er niet werkt en dat er een medewerker komt;
onderaan staat klein een code voor de medewerker. Wat je per code doet, staat
hieronder. Elk foutscherm is te bekijken via `?foutscherm=` achter het adres,
met `usb`, `nodata`, `busy`, `browser`, `sensor1`, `sensor2`, `sensor12`,
`button1` of `button2`.

### Foutcodes

Zodra het probleem opgelost is, wordt het scherm groen en gaat het spel
vanzelf verder.

**KB-01: Het spel vindt de controllers niet.** De controllerbox is niet
verbonden met de computer.

1. Kijk of de **USB-kabel** van de controllerbox goed in de computer zit.
2. Trek de USB-kabel van de controllerbox uit de computer, wacht 5 seconden en
   steek hem er weer in.
3. Nog niet? Klik onderaan het foutscherm op **Controllers verbinden**, kies de
   controller in de lijst en klik op **Verbinden**.

**KB-02: De controllers sturen niets.** De controllerbox is verbonden, maar het
spel krijgt geen signaal.

1. Leg beide controllers **stil in hun houder**.
2. Trek de USB-kabel van de controllerbox uit de computer, wacht 5 seconden en
   steek hem er weer in. De box start dan opnieuw.
3. Werkt het nog niet? Druk op **F5** om het spel opnieuw te laden.

**KB-03: De controllers zijn bezet.** Een ander venster of programma gebruikt
de controllers al.

1. Sluit de andere tabbladen of vensters met het spel, en de Arduino-app.
2. Trek de USB-kabel van de controllerbox uit de computer, wacht 5 seconden en
   steek hem er weer in.
3. Werkt het nog niet? Druk op **F5** om het spel opnieuw te laden.

**KB-04: Verkeerde browser.** Deze browser kan niet met de controllers praten.

1. Sluit dit venster.
2. Open **Google Chrome** (of Microsoft Edge) en open het spel daarin.

**KB-11 / KB-12 / KB-13: De controller van speler 1 / speler 2 / beide
controllers werkt niet.** Het spel voelt geen beweging. Meestal zit er een
draad los.

1. Volg de draad van de controller naar de controllerbox. Zit de stekker **aan
   beide kanten** goed vast? Duw hem stevig aan.
2. Kijk of de draad nergens geknikt, geplet of kapot is.
3. Leg de controller daarna **stil in de houder**. Na een paar seconden werkt
   hij weer.
4. Nog niet? Trek de USB-kabel van de controllerbox uit de computer, wacht 5
   seconden en steek hem er weer in.

**KB-21 / KB-22: De knop van speler 1 / speler 2 blijft ingedrukt.** Het spel
denkt dat iemand de knop de hele tijd indrukt.

1. Kijk of er niets op de knop ligt en of hij niet klemt. Druk hem een paar
   keer in en laat hem los.
2. Kijk of de draadjes van de knop elkaar nergens raken.
3. Nog niet? Trek de USB-kabel van de controllerbox uit de computer, wacht 5
   seconden en steek hem er weer in.

## Gebruikte technologie

| Onderdeel            | Wat we gebruiken                                          |
| -------------------- | --------------------------------------------------------- |
| Game-engine          | [Phaser 4](https://phaser.io) (de enige package die in het spel zelf zit) |
| Programmeertaal      | TypeScript                                                |
| Ontwikkelserver en build | [Vite](https://vite.dev)                              |
| Verbinding controllers | Web Serial: de browser leest rechtstreeks via USB, zonder server |
| Online zetten        | Vercel                                                    |
| Microcontroller      | Arduino (C++), met de libraries `Wire` en `MPU6050_light` (van rfetick) |
| Votebox              | Arduino (C++) op een ESP32, met `Adafruit_NeoPixel`, `WebServer`, `DNSServer`, `ESPmDNS` en `Preferences` |

De versies van de packages staan in [package.json](package.json).

## Hardware

Eén **ESP32-S3** met per speler een **MPU-6050** (bewegingssensor) en een knop.

| Aansluiting | Speler 1 | Speler 2 |
| ----------- | -------- | -------- |
| Sensor SDA  | GPIO 8   | GPIO 10  |
| Sensor SCL  | GPIO 9   | GPIO 11  |
| Knop (+ GND) | GPIO 4  | GPIO 5   |

Beide sensoren delen 3V3 en GND. De I²C-snelheid staat op 10 kHz omdat de
spiraalkabels lang zijn.

De sketch staat in
[hardware/kaboeko-official-controllers/](hardware/kaboeko-official-controllers/).
Upload die met de Arduino IDE en sluit daarna de Serial Monitor, anders is de
poort bezet. In `hardware/` staat ook de votebox (zie [Votebox](#votebox)); de
andere mappen zijn eerdere testversies, de Nunchuk-sketch houden we als reserve.

De ESP32 stuurt 50 keer per seconde per speler een regel JSON over USB:

```json
{"p":1,"mpu":1,"x":12.3,"y":-4.1,"z":87.0,"shake":0,"btn":0}
```

`p` = speler, `mpu` = sensor gevonden, `x`/`y`/`z` = hoeken, `btn` = knop. De
minigames gebruiken alleen de knop en de richting, niet het schudden.

## De code

### Mappen en bestanden

**De spelcode (`src/`)**

| Map of bestand | Wat erin zit                                              |
| -------------- | --------------------------------------------------------- |
| `main.ts`      | Start het spel en somt de schermen op                     |
| `config.ts`    | Spelgrootte (1920 x 1280) en scherpte                     |
| `scenes/`      | Het menu en per minigame een eigen map                    |
| `shared/`      | Wat de minigames delen: uitleg, geluid, muziek, teksten   |
| `input/`       | Controllers, muis, toetsenbord, kalibratie en foutscherm  |
| `data/`        | De boekentips                                             |

**De rest**

| Map of bestand   | Wat erin zit                                 |
| ---------------- | -------------------------------------------- |
| `index.html`     | De pagina waarin het spel draait             |
| `public/assets/` | Tekeningen, geluiden, muziek en lettertypes  |
| `hardware/`      | De Arduino-sketches (controllers en votebox) |

### Zo is een minigame opgebouwd

| Bestand          | Wat het doet               |
| ---------------- | -------------------------- |
| `...Scene.ts`    | Het spel zelf              |
| `...Config.ts`   | De instellingen            |
| `...Sounds.ts`   | De geluiden                |
| `...Tutorial.ts` | De uitleg voor de spelers  |

### Van controller tot scherm

**ESP32** → **USB** → `SerialController.ts` → `InputManager.ts` → **minigame**

`InputManager` zet de stand van de controller om naar een plek op het scherm. De
minigames hoeven dus niet te weten of je met een controller, muis of
toetsenbord speelt. Gevoeligheid en rust van de cursor stel je in via
[controllerConfig.ts](src/input/controllerConfig.ts).

## Votebox

Naast het spel staat een votebox voor de vraag van de dag: bezoekers stemmen ja
of nee met een strookje van hun stempelkaart. Een **ESP32** telt de stemmen met
een lichtsluis per gleuf en toont ze op twee ledstrips (groen voor ja, rood
voor nee, één lampje per stem). Is een lijn vol (18 lampjes), dan beginnen
beide lijnen opnieuw; de teller op de webpagina telt verder.

De votebox heeft geen internet nodig. Hij maakt zijn eigen wifinetwerk (access
point) en draait daarop een kleine webserver met de uitslag.

- **Wifi:** `Stembus-Boektopia`, adres `boektopia.stembus` (of `stembus.local`
  via mDNS). Een DNS-server stuurt elk adres naar de stembus, zodat de pagina op
  een gsm meestal vanzelf opent.
- **Webpagina:** de vraag van de dag, ja/nee met percentages, vorige dagen
  bekijken, **Dag afsluiten** (bewaren en de teller op 0 zetten), de vraag
  aanpassen en een CSV-download (`dag;vraag;ja;nee`). De pagina ververst niet
  vanzelf.
- **Opslag:** de stemmen, de vraag en de afgesloten dagen staan in het
  flashgeheugen (`Preferences`), zodat ze een stroomonderbreking overleven.
- **Eén strookje = één stem:** na een stem telt dezelfde gleuf 300 ms niet.
- **Beveiliging:** alleen via het wifiwachtwoord. De pagina zelf heeft geen
  login: wie op de wifi zit, kan de teller op 0 zetten.
- **Noodknop:** de BOOT-knop 3 seconden ingedrukt houden zet de teller op 0
  (zonder te bewaren).
- **Zendvermogen:** laag gezet (8,5 dBm) tegen herstarts door stroompieken. Het
  bereik is daardoor maar een paar meter. Voor de definitieve versie: een ESP32
  met antenne-aansluiting (bv. ESP32-S3-DevKitC-1U) met een externe
  2,4 GHz-antenne en een 5V-voeding, zodat het zendvermogen omhoog mag.

| Aansluiting    | GPIO |
| -------------- | ---- |
| Lichtsluis ja  | 6    |
| Lichtsluis nee | 15   |
| Ledstrip ja    | 17   |
| Ledstrip nee   | 8    |
| BOOT-knop      | 0    |

De sketch staat in [hardware/kaboeko-votebox/](hardware/kaboeko-votebox/).
Upload die met de Arduino IDE (bord: ESP32, library: Adafruit NeoPixel).
Het wifiwachtwoord staat niet in de repo: kopieer `wifi.example.h` naar
`wifi.h` en vul het wachtwoord in. Het echte wachtwoord staat in de
pdf-handleiding die Boektopia van ons kreeg.

## Bronnen

- **Tekeningen:** allemaal zelf gemaakt.
- **Muziek en geluidseffecten:** [Pixabay](https://pixabay.com).
- **Stemfragmenten (quotes van boekpersonages):** online gevonden. De rechten
  liggen bij de oorspronkelijke makers. Voor echt gebruik op Boektopia moet dit
  nagekeken worden.
- **Boekcovers bij de boekentips:** de covers zijn van de uitgevers en auteurs
  van die boeken.

## Gebruik van AI

We gebruikten AI als hulp bij het programmeren, vooral **Claude Code**
(Anthropic) en beperkt **GitHub Copilot**. Commits waaraan AI meewerkte, hebben
in de git-geschiedenis meestal een regel `Co-Authored-By`.