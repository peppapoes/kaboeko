# Het land van Kaboeko

Game gebouwd met [Phaser 4](https://phaser.io), [Vite](https://vite.dev) en TypeScript.

## Vereisten

- [Node.js](https://nodejs.org) 20.19+ of 22.12+ (inclusief npm)

## Installeren

```bash
npm install
```

## Starten

| Commando          | Wat het doet                                                  |
| ----------------- | ------------------------------------------------------------- |
| `npm run dev`     | Start de dev-server op http://localhost:8080 (met hot reload) |
| `npm run build`   | Controleert de types en maakt een productie-build in `dist/`  |
| `npm run preview` | Serveert de productie-build uit `dist/` lokaal                |

## Mappenstructuur

```
index.html          HTML-pagina waarin de game draait
public/assets/      Afbeeldingen, geluid en andere bestanden (worden 1-op-1 gekopieerd)
src/main.ts         Game-configuratie (schaalt mee met het scherm)
src/config.ts       Gamegrootte (1920x1280, verhouding 3:2) en instellingen voor scherpe weergave
src/scenes/         Phaser-scenes: MenuScene, en per minigame een eigen map
                    (fantasy/, adventure/, komedie/, detective/, geschiedenis/)
src/shared/         Code die meerdere minigames gebruiken (countdown, terugknop,
                    tutorial, geluid, muziek, poppetjes-animaties, ...)
src/input/          Muis en controller (ESP32), voor alle scenes
docs/               Demovideo's en andere documentatie (komt niet mee online)
hardware/           Arduino-sketch van de controller (komt niet mee online)
```

## Scherpe weergave (Retina)

De game wordt intern op 2× resolutie getekend (3840x2560), zodat alles scherp
blijft op Retina-schermen. In je scenes werk je gewoon met 1920x1280:

- Roep `setupCamera(this)` aan als eerste regel in de `create()` van elke scene.
- Gebruik `GAME_WIDTH` / `GAME_HEIGHT` uit `config.ts` in plaats van `this.scale.width`.
- Geef tekst `resolution: RENDER_SCALE` mee in de stijl.
- Gebruik `pointer.worldX` / `pointer.worldY` voor muis- en touchposities.

## Controller (ESP32 + MPU-6050)

Speler 1 kan de cursor besturen met een controller (Web Serial, alleen in
**Chrome of Edge**). Zonder controller werkt alles gewoon met de muis.
Code: `src/input/` — instellingen in `src/input/controllerConfig.ts`.
De Arduino-sketch staat in `hardware/kaboeko_mpu6050/`.

- **Verbinden:** klik rechtsboven op *Connect controller* en kies de poort.
  Daarna verbindt de game vanzelf opnieuw bij het laden of opnieuw insteken.
  Sluit de Serial Monitor van de Arduino IDE, anders is de poort bezet.
- **Twee controllers:** klik daarna op *Connect controller 2* en kies de
  tweede poort. De controller die het eerst verbonden is, wordt speler 1, de
  andere speler 2 (ook als beide sketches `PLAYER = 1` hebben; zet je in een
  sketch `PLAYER = 2`, dan is die altijd speler 2). Het label rechtsboven toont
  wie wat heeft. Speler 2 is in de game "de muis": de controller van speler 2
  neemt de muis over (bewegen en klikken met de knop), dus elke scene werkt er
  meteen mee. Zolang die controller verbonden is, beweegt de echte muis
  speler 2 niet; een muisklik telt dan op de plek van de controller van speler 2.
- **Toetsen:** `C` = huidige stand wordt het midden (kalibreren), `T` = wisselen
  tussen muis en controller, `Shift+D` = debugpaneel, `R` = min/max in het
  debugpaneel resetten, `Spatie` = knop van speler 1.
- **Terug naar start (voor developers):** houd de knoppen van beide controllers
  3 seconden tegelijk ingedrukt, dan gaat het spel van overal terug naar het
  startscherm (`RESET_HOLD_MS` in `InputManager.ts`).
- **Zonder controller (toetsenbord):** speler 1 kan met het toetsenbord spelen,
  speler 2 blijft op de muis. `ZQSD` / `WASD` of de pijltjes bewegen speler 1,
  `Spatie` / `Enter` is de knop. In het menu, komedie, detective en
  geschiedenis doet de eerste van die toetsen het toetsenbord de controller van
  speler 1 worden: alles werkt dan zoals met een controller (twee spelers).
  Fantasie gebruikt dit ook. `T` gaat terug naar alleen de muis. Een echte
  controller neemt het over zodra die data stuurt. Avontuur heeft zijn eigen
  toetsenbordbesturing.

### Wijzen of kantelen (`CONTROL_MODE`)

- `'point'` (standaard): zoals een Wii-afstandsbediening. Waar je naar wijst,
  staat de cursor. Boven/onder komt van een kantelhoek (`PITCH_AXIS`),
  links/rechts van het draaien (`z`, de gyroscoop).
- `'rate'`: zoals een joystick. Hoe schuiner je kantelt, hoe sneller de cursor
  beweegt. De instellingen daarvoor staan onder `RATE`.

**Kalibreren in de houder gaat vanzelf.** Ligt een controller 3 seconden stil
(`STILL_TIME`, binnen `STILL_TOLERANCE` = 0,8°), dan wordt die stand "wijzen
naar het midden". Dat gebeurt op elk moment en per controller apart: leg de
controllers terug in de houders en ze staan weer recht. Tijdens het spel telt
het alleen als de controller ongeveer even schuin ligt als de vorige keer in de
houder (`HOLDER_MATCH`, 10°). Een kind dat de controller heel stil vasthoudt,
of een controller die op tafel ligt, kalibreert dus niet. Het startscherm zegt
"leg de controllers in de houders en klik op een knop".

Op het titelscherm van elke minigame staat onder de titel, in het rood, "Leg
de controllers in de houder tot de cirkel vol is!" met een ring eronder. Elke
controller moet daar opnieuw 3 seconden stilliggen. Is de ring vol, dan gaat
de game verder naar de uitleg (`inputManager.whenCalibrated`; de plek van de
melding is `RECENTER_MESSAGE` in elke scene). Omdat `z` langzaam verloopt,
gebeurt dat bij elke minigame opnieuw. Ondertussen zijn alle cursors
onzichtbaar; daarna starten ze in het midden. Met `C` zet je het midden ook
meteen op de plek waar de controllers nu naar wijzen.

Wijzen de controllers in de houder niet recht naar het midden van het scherm,
zet dan in `RECENTER` hoeveel graden ze ernaast wijzen: `HOLDER_PITCH`
(omhoog) en `HOLDER_YAW` (naar rechts). Meten: kalibreer in de houder, wijs
dan naar het midden van het scherm en lees in het debugpaneel `from center`
af. Zet het tegengestelde getal in de instelling (staat er `up/down -20°`, dan
`HOLDER_PITCH: 20`).

**Afstemmen met kinderen:** druk `D` en kijk naar `pitch` en `yaw`, met de
min/max sinds de laatste `R`. Laat kinderen naar de randen wijzen en zet
`MAX_ANGLE_X` (links/rechts) en `MAX_ANGLE_Y` (boven/onder) op die waarden.

**Rustiger of sneller maken:** alles staat in `POINT_FEEL` in
`src/input/controllerConfig.ts` (de huidige waarden staan ook in het
debugpaneel, `D`):

| Instelling | Wat het doet |
|---|---|
| `DEAD_ZONE_X` / `DEAD_ZONE_Y` | Zoveel graden rond het midden blijft de cursor in het midden staan (links/rechts, op/neer). Op en neer is kleiner: een pols kantelt minder ver op en neer dan hij links en rechts draait. |
| `MAX_ANGLE_X` / `MAX_ANGLE_Y` | Zoveel graden kantelen om de rand van het scherm te halen. |
| `CURVE` | 1 = recht, 2 = kleine kantelingen bewegen weinig, grote veel. Hoger = rustiger in het midden. |
| `MAX_SPEED` | Zo snel mag de cursor hoogstens gaan (pixels per seconde): een ruk met de hand schiet niet weg. |
| `SMOOTHING` | Hoe zacht de cursor volgt (seconden): hoger = rustiger, maar trager. |
| `HOLD` / `HOLD_TIME` | Stilstaan op iets: is de cursor `HOLD_TIME` seconden rustig, dan blijft hij staan, en doet bibberen kleiner dan `HOLD` graden niets meer. Een grotere beweging laat los. Hoger = moeilijker per ongeluk weg te bibberen. |

### Richting klopt niet?

In `controllerConfig.ts`, onder `POINT`:

```ts
POINT: {
  PITCH_AXIS: 'y' as 'x' | 'y', // boven/onder reageert niet (of op het opzij draaien van je pols)? wissel 'x' en 'y'
  INVERT_PITCH: true,           // boven/onder omgekeerd? omzetten (true voor de official controllers)
  INVERT_YAW: true,             // links/rechts omgekeerd? omzetten (true voor de official controllers)
  PLAYERS: {},                  // uitzonderingen per speler, bv. { 2: { INVERT_YAW: false } }
},
```

Zit de sensor van één controller anders in de behuizing, zet dan onder
`PLAYERS` alleen voor die speler `INVERT_PITCH` of `INVERT_YAW` om. De andere
speler blijft de gewone instellingen gebruiken.

Voor de official controllers staat het zo: `PITCH_AXIS: 'y'`,
`INVERT_PITCH: true` en `INVERT_YAW: true`, voor beide spelers. Hun sensor ligt anders in de
controller dan bij de eerste MPU-6050-testcontroller, die `'x'`, `false` en
`true` nodig had. Zo werkt het in `src/input/InputManager.ts`. Eerst wordt
berekend hoeveel graden de controller van het midden af staat, en als
`INVERT_PITCH` of `INVERT_YAW` aan staat, wordt het teken omgedraaid:

```ts
private relativeAngles(state: PlayerState) {
  const P = CFG.POINT;
  const axis = P.PITCH_AXIS;
  const pitch = state[axis] - (axis === 'x' ? state.neutralX : state.neutralY);
  const yaw = wrapDegrees(state.z - state.neutralZ);   // z = draaien links/rechts
  return {
    pitch: P.INVERT_PITCH ? -pitch : pitch,
    yaw: P.INVERT_YAW ? -yaw : yaw,                    // hier wordt het omgedraaid
  };
}
```

Daarna wordt de hoek een plek op het scherm (in `pointTarget`, met de dode zone
en de curve uit `POINT_FEEL`). Een positieve `yaw` betekent: de cursor gaat naar
rechts.

```ts
x: GAME_WIDTH / 2 + pointCurve(yaw, F.DEAD_ZONE_X, F.MAX_ANGLE_X) * (GAME_WIDTH / 2),
```

**Waarom het kan omdraaien:** de formule verwacht een positieve `yaw` als je
naar rechts draait. Of de MPU-6050 `z` dan omhoog of omlaag telt, hangt af van
hoe hij in de controller ligt: in de official controllers telt hij omlaag als
je naar rechts draait (dus `INVERT_YAW: true`).

Welk teken goed is, hangt af van hoe de sensor in de controller ligt. Wordt de
sensor later anders ingebouwd, zet dan gewoon `INVERT_YAW` of `INVERT_PITCH`
weer om, zonder de code aan te passen.

In `'rate'`-modus gebruik je onder `RATE` de instellingen `INVERT_X`,
`INVERT_Y` en `SWAP_AXES`. Snelheid: `MAX_SPEED`, gevoeligheid: `DEAD_ZONE` en `MAX_ANGLE`.
