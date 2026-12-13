# Het land van Kaboeko: zo start je het spel

Voor de medewerkers van Boektopia. Je hoeft niets van code te kennen: volg de
stappen in volgorde en typ de commando's precies zoals ze er staan.

Woorden in **vet** zijn knoppen, toetsen, of dingen die je typt of op het scherm
ziet staan.

## Inhoud

1. [Wat je nodig hebt](#1-wat-je-nodig-hebt)
2. [Alles aansluiten](#2-alles-aansluiten)
3. [Het spel openen](#3-het-spel-openen)
4. [Volledig scherm](#4-volledig-scherm)
5. [De controllers verbinden](#5-de-controllers-verbinden)
6. [De controllers rechtzetten](#6-de-controllers-rechtzetten)
7. [Het geluid](#7-het-geluid)
8. [Elke dag](#8-elke-dag)
9. [Als er iets misloopt](#9-als-er-iets-misloopt)
10. [Hulp nodig?](#10-hulp-nodig)

## 1. Wat je nodig hebt

- De laptop en zijn lader
- **Google Chrome** op de laptop (Microsoft Edge werkt ook, andere browsers niet)
- Het dockingstation met de twee controllers: **blauw** is speler 1, **rood** is
  speler 2
- De USB-kabel van het dockingstation
- Het scherm en de HDMI-kabel
- De Bluetooth-zender en de koptelefoons

## 2. Alles aansluiten

1. Leg beide controllers in hun houder: **blauw links, rood rechts**.
2. Steek de **HDMI-kabel** van het scherm in de laptop.
3. Steek de **USB-kabel** van het dockingstation in de laptop.
4. Steek de lader van de laptop in het stopcontact en laat hem de hele dag
   aangesloten.
5. Zet eerst het scherm aan en daarna de laptop. Wacht tot je het bureaublad
   ziet.

## 3. Het spel openen

Er zijn twee versies van hetzelfde spel. Wij raden aan om de offline versie te gebruiken, indien de wifi onbetrouwbaar kan zijn.

|                | Online versie                  | Offline versie                                         |
| -------------- | ------------------------------ | ------------------------------------------------------ |
| Internet nodig | Ja, de hele dag                | Nee (alleen bij het installeren)                       |
| Wanneer        | Als de wifi betrouwbaar werkt  | Als de wifi niet betrouwbaar is (aangeraden op de beurs) |
| Voorbereiding  | Niets                          | Eén keer installeren                                   |

### Online versie

1. Open **Google Chrome**.
2. Typ bovenaan in de adresbalk **kaboeko.vercel.app** en druk op **Enter**.
3. Ga verder met [volledig scherm](#4-volledig-scherm).

### Offline versie: eerst één keer installeren

Om het voor de eerste keer te installeren, heb je wel internet nodig.

1. Installeer **Node.js**: ga naar [nodejs.org](https://nodejs.org), klik op de
   grote knop om de **LTS**-versie te downloaden, open het gedownloade bestand
   en klik telkens op **Next** tot de installatie klaar is.
2. Zet het bestand **kaboeko.zip**, dat je van het Kaboeko-team krijgt, op de
   laptop.
3. Open **Verkenner** (het mapje in de taakbalk) en ga naar kaboeko.zip.
4. Klik met de rechtermuisknop op **kaboeko.zip**, kies **Alles uitpakken** en
   klik daarna op **Uitpakken**. Er verschijnt een map **kaboeko**.
5. Open de map **kaboeko**. Zie je daarin nog een map kaboeko, open die dan ook.
   Je zit juist als je het bestand **package.json** ziet staan.
6. Klik bovenaan in de adresbalk van Verkenner, typ **cmd** en druk op
   **Enter**. Er opent een zwart venster.
7. Typ **npm install** en druk op **Enter**. Wacht tot het klaar is: dat kan een
   paar minuten duren. Dit hoef je maar één keer te doen.

Ga verder met het hoofdstukje hieronder, vanaf stap 4.

### Offline versie: het spel starten (elke keer)

1. Open **Verkenner** en ga naar de map **kaboeko** (die met package.json).
2. Klik bovenaan in de adresbalk, waar het pad staat (bijvoorbeeld _Deze pc >
   Bureaublad > kaboeko_). Het pad wordt blauw.
3. Typ **cmd** en druk op **Enter**. Er opent een zwart venster.
4. Typ in dat venster **npm run dev** en druk op **Enter**.
5. Wacht tot er een regel verschijnt met **http://localhost:8080**.
6. **Sluit het zwarte venster niet.** Je mag het wel minimaliseren (het streepje
   rechtsboven). Sluit je het, dan stopt het spel.
7. Open **Google Chrome**, typ in de adresbalk **localhost:8080** en druk op
   **Enter**.

> **Op een Mac:** open de app **Terminal**, typ **cd** gevolgd door een spatie,
> sleep de map kaboeko in het venster en druk op **Enter**. Voor de eerste
> installatie typ je daarna **npm install**, om het spel te starten
> **npm run dev**.

## 4. Volledig scherm

Druk op **F11**. Het spel vult nu het hele scherm. Druk nog eens op **F11** om
terug te gaan. Je kunt ook op de drie puntjes rechtsboven in Chrome klikken en
dan op volledig scherm.

## 5. De controllers verbinden

Dit doe je alleen de eerste keer. Daarna onthoudt Chrome het, ook na herstarten.

1. Klik met de muis of het touchpad van de laptop op het **Kaboeko-logo
   linksonder** in het spel. (Dat is een geheime knop: de kinderen kunnen hem
   niet gebruiken.)
2. Er opent een klein venster met een lijst. Kies de controllerbox:
   **USB JTAG/serial debug unit**.
3. Klik op **Verbinden**.
4. Druk op **Shift + D**: rechtsboven staan nu **P1** en **P2**, elk met een controller-icoontje: beide
   controllers zijn verbonden. Staat er **P2 mouse**, dan stuurt de controller
   van speler 2 niets (zie [als er iets misloopt](#9-als-er-iets-misloopt)).
5. Druk opnieuw op **Shift + D**. Die knoppen verdwijnen weer.

De online en de offline versie onthouden dit apart. Gebruik je allebei, verbind
de controllers dan in allebei één keer.

## 6. De controllers rechtzetten

De controllers weten pas waar het midden van het scherm is als ze even stil in
hun houder liggen.

1. Laat beide controllers **3 seconden stil** in hun houder liggen.
2. Neem een controller en wijs naar het scherm. Het handje moet bewegen.
3. Wijst hij scheef of beweegt hij de verkeerde kant op? Leg hem terug in de
   houder en wacht 3 seconden.

Voor elk minigame vraagt het spel dit ook zelf.

## 7. Het geluid

1. Zet het volume van de laptop aan.
2. Steek de kabel van de Bluetooth-zender in de koptelefoonaansluiting van de
   laptop. Zet de zender op zenden (**TX**) en koppel de koptelefoons.
3. Zet de koptelefoons aan en controleer of je het muziekje van het startscherm
   hoort. Hoor je niets, klik dan één keer op het scherm of druk op een toets:
   Chrome speelt pas daarna geluid af.

**Klaar?** Speel met twee personen één volledig spel. Werkt alles tot en met het
boek met de boekentips, dan is de stand klaar.

## 8. Elke dag

### 's Ochtends opstarten

1. Zet het scherm en de laptop aan.
2. Open het spel ([online of offline](#3-het-spel-openen)).
3. Druk op **F11**.
4. Leg beide controllers 3 seconden stil in hun houder.
5. Zet de koptelefoons aan en controleer het geluid.
6. Wijs met elke controller naar het scherm en druk op de knop. Werkt het, dan
   ben je klaar.

### 's Avonds afsluiten

1. Druk op **F11** en sluit Chrome.
2. Offline versie: sluit ook het zwarte venster.
3. Sluit de laptop af en zet het scherm uit.
4. Leg de controllers in hun houder.
5. Hang de koptelefoons aan de lader.

## 9. Als er iets misloopt

### De drie snelste oplossingen

1. Leg de controllers 3 seconden stil in de houder.
2. Trek de USB-kabel van het dockingstation uit, wacht 5 seconden en steek hem
   terug in.
3. Druk op **F5** (het spel opnieuw laden).

### Er staat een foutmelding op het scherm

Zoek de code onderaan het foutscherm op in deze tabel. Zodra alles weer werkt, wordt de
kaart groen en spelen de kinderen verder. Je hoeft niets te klikken.

| Code      | Wat er mis is                        | Wat je doet                                                                                                                                     |
| --------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **KB-01** | Het spel vindt de controllers niet   | Steek de USB-kabel goed in. Helpt dat niet: uittrekken, 5 seconden wachten, terug insteken. Nog niet? Klik op **Controllers verbinden**.          |
| **KB-02** | De controllers sturen niets          | Leg beide controllers in de houder. Trek de USB-kabel uit, wacht 5 seconden en steek hem terug in. Nog niet? Druk op **F5**.                     |
| **KB-03** | De controllers zijn bezet            | Sluit alle andere tabbladen en vensters met het spel. Trek de USB-kabel uit en steek hem terug in. Druk op **F5**.                              |
| **KB-04** | Verkeerde browser                    | Open het spel in **Google Chrome** of **Microsoft Edge**.                                                                                       |
| **KB-11** | Controller speler 1 (blauw) werkt niet | Duw de stekker van de draad aan beide kanten stevig aan. Kijk of de draad nergens geknikt of kapot is. Leg de controller stil in de houder. |
| **KB-12** | Controller speler 2 (rood) werkt niet  | Zoals bij KB-11, voor de rode controller.                                                                                                      |
| **KB-13** | Beide controllers werken niet        | Zoals bij KB-11, voor beide controllers.                                                                                                        |
| **KB-21** | Knop speler 1 blijft ingedrukt       | Kijk of er niets op de knop ligt. Druk hem een paar keer in. Nog niet? USB-kabel uittrekken en terug insteken.                                   |
| **KB-22** | Knop speler 2 blijft ingedrukt       | Zoals bij KB-21, voor de rode controller.                                                                                                       |

Op het foutscherm staat ook dat je op **Esc** kunt drukken. Doe dat niet aan de
stand: het spel werkt dan alleen nog met de muis.

### Problemen zonder foutmelding

| Probleem                                    | Wat je doet                                                                                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Een handje wijst scheef of loopt weg        | Leg die controller 3 seconden stil in de houder.                                                                                             |
| Een knop doet niets                         | Kijk de draad na en neem contact op.                                                                                                         |
| Het grote scherm blijft zwart               | Kijk of de HDMI-kabel aan beide kanten goed zit en of de laptop niet in slaap is gevallen. Blijft het zwart, bel 4U Renting: +32 475 80 29 92. |
| Het spel vult niet het hele scherm          | Druk op **F11**.                                                                                                                             |
| Geen geluid                                 | Kijk het volume en de koptelefoons na. Klik één keer in het spel.                                                                            |
| Online versie: de pagina laadt niet         | Kijk de wifi na, of gebruik de offline versie.                                                                                               |
| Offline versie: "Deze site is niet bereikbaar" | Het zwarte venster is gesloten. [Start het spel opnieuw](#offline-versie-het-spel-starten-elke-keer).                                     |
| De lijst bij Connect controller is leeg     | Kijk de USB-kabel na en sluit andere vensters met het spel.                                                                                  |
| Er staat plots groene tekst of een extra paneel | Druk op **F5**.                                                                                                                          |
| De kinderen zitten vast in een spel         | Houd de knoppen van beide controllers 3 seconden tegelijk ingedrukt: het spel gaat terug naar het startscherm.                               |

### Werkt niets meer? Alles opnieuw opstarten

1. Sluit Chrome (en bij de offline versie ook het zwarte venster).
2. Trek de USB-kabel van het dockingstation uit, wacht 5 seconden en steek hem
   terug in.
3. Leg beide controllers in hun houder.
4. [Open het spel](#3-het-spel-openen) opnieuw en druk op **F11**.
5. Werkt het nog niet? Herstart de laptop en begin opnieuw.

### De laptop klaarzetten voor de beurs

- Zet slaapstand en schermbeveiliging uit, zodat het scherm de hele dag aan
  blijft.
- Stel automatische updates uit tijdens de beursdagen.
- Zet het spel in Chrome als bladwijzer.

## 10. Hulp nodig?

Neem contact op met het Kaboeko-team. De e-mailadressen staan in hoofdstuk 10
van de handleiding. Vermeld:

- de code op het foutscherm (bijvoorbeeld KB-11), als er een is;
- wat je al geprobeerd hebt;
- een foto van het scherm, als dat kan.
