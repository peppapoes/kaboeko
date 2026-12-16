#include <Adafruit_NeoPixel.h>
#include <Preferences.h>
#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include "assets.h"
#include "wifi.h"

const char* WIFI_NAAM       = "Stembus-Boektopia";
const char* SITE_NAAM       = "boektopia.stembus";   // adres van de pagina

const int SENSOR_JA   = 6;
const int SENSOR_NEE  = 15;
const int LED_JA_PIN  = 17;
const int LED_NEE_PIN = 8;
const int RESET_KNOP  = 0;     // BOOT-knop op het bordje
const int AANTAL_LEDS = 29;    // aantal leds op jullie strips

Adafruit_NeoPixel stripJa(AANTAL_LEDS, LED_JA_PIN, NEO_GRB + NEO_KHZ800);
Adafruit_NeoPixel stripNee(AANTAL_LEDS, LED_NEE_PIN, NEO_GRB + NEO_KHZ800);
Preferences geheugen;
WebServer server(80);
DNSServer dns;

int stemmenJa = 0;
int stemmenNee = 0;
String vraag = "Vraag van de dag";
String historiek = "";          // elke regel: dag;vraag;ja;nee
unsigned long laatsteJa = 0, laatsteNee = 0, resetStart = 0;

volatile bool signaalJa = false;
volatile bool signaalNee = false;
void IRAM_ATTR straalJaGebroken()  { signaalJa = true; }
void IRAM_ATTR straalNeeGebroken() { signaalNee = true; }

// ================= leds en geheugen =================
const int BALK_LEDS = 18;      // zoveel lampjes maken de lijn vol (lampje 0 telt niet mee)
int basisJa = 0;               // stand van de teller toen de lampjes het laatst opnieuw begonnen
int basisNee = 0;

void toonBalken() {
  int ledsJa  = constrain(stemmenJa  - basisJa,  0, BALK_LEDS);   // 1 stem = 1 lampje
  int ledsNee = constrain(stemmenNee - basisNee, 0, BALK_LEDS);

  stripJa.clear();
  stripNee.clear();
  // lampje 0 zit verstopt en brandt altijd
  stripJa.setPixelColor(0, stripJa.Color(0, 255, 0));
  stripNee.setPixelColor(0, stripNee.Color(255, 0, 0));
  for (int i = 1; i <= ledsJa; i++)  stripJa.setPixelColor(i, stripJa.Color(0, 255, 0));    // groen
  for (int i = 1; i <= ledsNee; i++) stripNee.setPixelColor(i, stripNee.Color(255, 0, 0)); // rood
  stripJa.show();
  stripNee.show();

  // is een van de twee lijnen vol? Even laten zien, dan beginnen beide lijnen opnieuw.
  // De tellers op de site tellen gewoon verder.
  if (ledsJa >= BALK_LEDS || ledsNee >= BALK_LEDS) {
    delay(1500);
    basisJa  = stemmenJa;
    basisNee = stemmenNee;
    bewaar();
    toonBalken();
  }
}

void bewaar() {
  geheugen.putInt("ja", stemmenJa);
  geheugen.putInt("nee", stemmenNee);
  geheugen.putInt("bja", basisJa);
  geheugen.putInt("bnee", basisNee);
  geheugen.putString("vraag", vraag);
  geheugen.putString("hist", historiek);
  Serial.printf("Ja: %d   Nee: %d\n", stemmenJa, stemmenNee);
}

// ================= hulpfuncties voor de site =================
String veilig(String s) {
  s.replace("&", "&amp;"); s.replace("<", "&lt;");
  s.replace(">", "&gt;");  s.replace("\"", "&quot;"); s.replace("'", "&#39;");
  return s;
}

int aantalDagen() {
  int n = 0;
  for (unsigned int i = 0; i < historiek.length(); i++) if (historiek[i] == '\n') n++;
  return n;
}

// haalt dag nummer k (1 = eerste afgesloten dag) uit de historiek
bool haalDag(int k, String &v, int &ja, int &nee) {
  int start = 0, nr = 0;
  while (start < (int)historiek.length()) {
    int einde = historiek.indexOf('\n', start);
    if (einde < 0) einde = historiek.length();
    String r = historiek.substring(start, einde);
    start = einde + 1;
    nr++;
    if (nr != k) continue;
    int a = r.indexOf(';'), b = r.indexOf(';', a + 1), c = r.indexOf(';', b + 1);
    if (a < 0 || b < 0 || c < 0) return false;
    v   = r.substring(a + 1, b);
    ja  = r.substring(b + 1, c).toInt();
    nee = r.substring(c + 1).toInt();
    return true;
  }
  return false;
}

void stuurTerug() {
  server.sendHeader("Location", "/");
  server.send(303);
}

// ================= de pagina (jullie ontwerp) =================
const char STIJL[] PROGMEM = R"css(
:root{--lucht:#a7e4ee;--plank:#93d2de;--rug:#9adbe6;--navy:#03314e;--blauw:#2f6ab4;--rood:#d23636;--w:min(460px,100vw)}
*{box-sizing:border-box}
html,body{margin:0}
html{background:#fff;overflow-x:hidden}
.pagina{overflow-x:clip}
body{font-family:Andika,"Trebuchet MS","Avenir Next","Segoe UI",Roboto,sans-serif;color:var(--navy);
 background:var(--lucht) url(/achtergrond.svg) center top/393px 852px repeat}
.kop{position:relative;z-index:3;display:block;width:100%;height:103px}
.kolom{width:var(--w);margin:0 auto;position:relative}
.top{position:relative;margin:-74px auto 0;z-index:2;width:var(--w)}
.top .bord{display:block;width:64%;margin:0 auto}
.bordtekst{position:absolute;left:23%;right:23%;top:66%;transform:translateY(-50%) rotate(-1.5deg);text-align:center;color:#fff;font-weight:700;font-size:calc(var(--w)/23);line-height:1.2;overflow-wrap:anywhere}
.bordtekst.middel{font-size:calc(var(--w)/28)}.bordtekst.lang{font-size:calc(var(--w)/34)}
.bordtekst small{display:block;font-size:.7em;opacity:.8;margin-bottom:.15em}
.pijl{position:absolute;top:60%;width:calc(var(--w)/11);height:calc(var(--w)/11);border-radius:50%;background:#fff;display:grid;place-items:center;font-size:calc(var(--w)/16);font-weight:700;text-decoration:none;box-shadow:0 4px 8px rgba(0,0,0,.15)}
.pijl.links{left:1.5%;color:var(--blauw)}.pijl.rechts{right:1.5%;color:var(--rood)}.pijl.uit{opacity:.35}
.bordje{position:relative;font-size:calc(var(--w)/24)}
.bordje img{display:block;width:100%}
.bordje.ja{width:112%;margin:24px 0 0 23%}
.bordje.nee{width:107%;margin:10px 0 0 -28%}
.inhoud{position:absolute;transform:translate(-50%,-50%);text-align:center;width:40%}
.ja .inhoud{left:25.2%;top:52.4%;transform:translate(-50%,-50%) rotate(-4deg)}
.nee .inhoud{left:70.6%;top:49.2%;transform:translate(-50%,-50%) rotate(6.4deg)}
.pil{display:inline-block;color:#fff;font-family:Oswald,"Arial Narrow","Roboto Condensed","Helvetica Neue",sans-serif;font-stretch:condensed;font-weight:700;font-size:1.25em;padding:.2em 1.4em;border-radius:999px}
.ja .pil{background:var(--blauw);transform:rotate(-2deg)}.nee .pil{background:var(--rood);transform:rotate(3deg)}
.getal{display:block;font-size:3.6em;font-weight:800;line-height:1.05;margin-top:.1em;font-variant-numeric:tabular-nums}
.pct{display:block;font-size:.8em;font-weight:700;opacity:.5}
.acties{display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:26px}
.knop{font:inherit;font-weight:700;font-size:calc(var(--w)/17);border:0;border-radius:999px;padding:.55em 1.6em;background:var(--rood);color:#fff;cursor:pointer;text-decoration:none;box-shadow:0 5px 0 #9e2323}
.klein{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.klein a{background:#fff;color:var(--navy);border-radius:999px;padding:10px 20px;font-weight:700;text-decoration:none;box-shadow:0 3px 8px rgba(0,0,0,.12)}
details{width:min(380px,92%);margin-top:10px;background:#fff;border-radius:18px;padding:12px 16px}
summary{font-weight:700;cursor:pointer}
details input,details button{font:inherit;font-size:16px;width:100%;padding:12px;border-radius:12px;margin-top:10px}
details textarea{font:inherit;font-size:16px;width:100%;padding:12px;border-radius:12px;margin-top:10px;border:1px solid #cfdde3;resize:vertical;box-sizing:border-box}
details button{border:0;font-weight:700;cursor:pointer;background:var(--navy);color:#fff}
details button.leeg{background:#fff;color:var(--rood);border:2px solid var(--rood)}
@media(min-width:900px){
 :root{--w:540px}
 .kolom{width:min(1100px,96vw)}
 .borden{display:grid;grid-template-columns:1fr auto 1fr;align-items:start;margin-top:60px}
 .borden{--b:min(330px,28vw)}
 .bordje.ja,.bordje.nee{width:var(--b);height:calc(var(--b)*1.45);overflow:hidden;margin:0;font-size:min(20px,1.75vw)}
 .bordje.ja{grid-column:1;justify-self:end}.bordje.nee{grid-column:3;justify-self:start}
 .borden .acties{grid-column:2;grid-row:1;margin:calc(min(330px,28vw)*.5) 16px 0;width:230px;position:relative}
 .borden .knop{font-size:21px;padding:.5em 1.2em}
 .borden .klein{flex-direction:column;align-items:center;gap:8px}
 .borden .klein a{padding:8px 16px;font-size:14px}
 .borden details{position:absolute;top:100%;left:0;right:0;width:auto;margin-top:10px;z-index:5}
 .borden details .paneel{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);width:420px;background:#fff;border-radius:18px;padding:6px 16px 16px;box-shadow:0 10px 30px rgba(0,0,0,.25)}   /* klapt naar boven open, de pagina wordt niet langer */
 .ja .inhoud{left:46.4%;top:calc(var(--b)*.3175);width:70%}.nee .inhoud{left:49.8%;top:calc(var(--b)*.348);width:70%}
 .getal{font-size:4em}
  .pagina footer{margin-top:-110px}   /* stokjes verdwijnen achter de footer */
}
footer{position:relative;z-index:4;height:149px;margin-top:10px}
footer .rand{display:block;width:100%;height:149px}
footer .logo{position:absolute;left:0;bottom:9px;height:46px}
)css";

void paginaHoofd() {
  int n = aantalDagen();
  int dag = server.hasArg("dag") ? server.arg("dag").toInt() : 0;   // 0 = vandaag
  if (dag < 0 || dag > n) dag = 0;

  String v; int ja, nee;
  if (dag == 0) { v = vraag; ja = stemmenJa; nee = stemmenNee; }
  else if (!haalDag(dag, v, ja, nee)) { dag = 0; v = vraag; ja = stemmenJa; nee = stemmenNee; }

  int tot = ja + nee;
  int pJa  = tot ? (ja * 100 + tot / 2) / tot : 0;
  int pNee = tot ? 100 - pJa : 0;

  // pijlen: links = oudere dag, rechts = nieuwere dag
  int ouder   = (dag == 0) ? n : dag - 1;            // 0 = er is geen oudere dag
  int nieuwer = (dag == 0) ? -1 : (dag < n ? dag + 1 : 0);

  String h = "<!DOCTYPE html><html lang='nl'><head><meta charset='utf-8'>"
             "<meta name='viewport' content='width=device-width,initial-scale=1'>"
             "<title>Stembus Kaboeko</title><style>";
  h += FPSTR(STIJL);
  h += "</style></head><body><div class='pagina'><img class='kop' src='/header.svg' alt=''><div class='kolom'>";

  // houten bord met pijlen
  h += "<div class='top'><img class='bord' src='/bordje.svg' alt=''>";
  // de vraag staat in het houten bord; lange vragen krijgen kleinere letters
  String grootte = v.length() > 70 ? " lang" : (v.length() > 40 ? " middel" : "");
  h += "<div class='bordtekst" + grootte + "'>";
  if (dag > 0) h += "<small>Dag " + String(dag) + "</small>";
  h += veilig(v) + "</div>";
  // pijlen staan er altijd; als er geen vorige of volgende dag is, zijn ze vaag
  if (ouder > 0)    h += "<a class='pijl links' href='/?dag=" + String(ouder) + "' aria-label='Vorige dag'><svg viewBox='0 0 54 43' width='54%' aria-hidden='true'><path d='M3.7 21.5H50.2M17.3 40L3.7 21.5 17.3 3' fill='none' stroke-width='6' stroke-linecap='round' stroke='#2B69B4'/></svg></a>";
  else              h += "<span class='pijl links uit'><svg viewBox='0 0 54 43' width='54%' aria-hidden='true'><path d='M3.7 21.5H50.2M17.3 40L3.7 21.5 17.3 3' fill='none' stroke-width='6' stroke-linecap='round' stroke='#2B69B4'/></svg></span>";
  if (nieuwer >= 0) h += "<a class='pijl rechts' href='/?dag=" + String(nieuwer) + "' aria-label='Volgende dag'><svg viewBox='0 0 54 43' width='54%' aria-hidden='true'><path d='M49.5 21.5H3M35.9 40L49.5 21.5 35.9 3' fill='none' stroke-width='6' stroke-linecap='round' stroke='#D23636'/></svg></a>";
  else              h += "<span class='pijl rechts uit'><svg viewBox='0 0 54 43' width='54%' aria-hidden='true'><path d='M49.5 21.5H3M35.9 40L49.5 21.5 35.9 3' fill='none' stroke-width='6' stroke-linecap='round' stroke='#D23636'/></svg></span>";
  h += "</div>";

  // twee bordjes
  h += "<div class='borden'>";
  h += "<div class='bordje ja'><picture><source media='(min-width:900px)' srcset='/ja-desktop.svg'><img src='/ja.svg' alt=''></picture><div class='inhoud'><span class='pil'>JA!</span>"
       "<span class='getal'>" + String(ja) + "</span><span class='pct'>" + String(pJa) + "%</span></div></div>";
  h += "<div class='bordje nee'><picture><source media='(min-width:900px)' srcset='/nee-desktop.svg'><img src='/nee.svg' alt=''></picture><div class='inhoud'><span class='pil'>NEE!</span>"
       "<span class='getal'>" + String(nee) + "</span><span class='pct'>" + String(pNee) + "%</span></div></div>";

  // knoppen
  h += "<div class='acties'>";
  if (dag == 0) {
    h += "<form action='/nieuw' method='post' onsubmit=\"return confirm('Dag afsluiten? De uitslag wordt bewaard en de teller gaat op 0.')\">"
         "<button class='knop'>Dag afsluiten</button></form>";
    h += "<div class='klein'><a href='/'>&#8635; Vernieuwen</a><a href='/csv'>&#8681; Download (Excel)</a></div>";
  } else {
    h += "<a class='knop' href='/'>Terug naar vandaag</a>";
    h += "<div class='klein'><a href='/csv'>&#8681; Download (Excel)</a></div>";
  }
  // beheer (alleen vandaag)
  if (dag == 0) {
    h += "<details><summary>Beheer</summary><div class='paneel'>";
    h += "<form action='/vraag' method='post'><textarea name='v' rows='3' aria-label='Vraag van de dag'>" + veilig(vraag) + "</textarea>";
    h += "<button>Vraag opslaan</button></form>";
    h += "<form action='/reset' method='post' onsubmit=\"return confirm('Teller op 0 zetten ZONDER te bewaren?')\">";
    h += "<button class='leeg'>Teller op 0 (zonder bewaren)</button></form></div></details>";
  }
  h += "</div>";
  h += "</div>";   // einde borden


  h += "</div><footer><img class='rand' src='/footer.svg' alt=''><img class='logo' src='/logo.svg' alt='Kaboeko'></footer></div></body></html>";
  server.send(200, "text/html", h);
}

// stuurt een afbeelding uit het geheugen (assets.h) naar de gsm
void stuurSvg(const char* svg) {
  server.sendHeader("Cache-Control", "max-age=86400");
  server.send_P(200, "image/svg+xml", svg, strlen_P(svg));
}

void paginaVraag() {
  vraag = server.arg("v");
  vraag.replace(";", ",");
  vraag.replace("\r", "");
  vraag.replace("\n", " ");
  bewaar();
  stuurTerug();
}

void paginaNieuweDag() {
  historiek += String(aantalDagen() + 1) + ";" + vraag + ";" + String(stemmenJa) + ";" + String(stemmenNee) + "\n";
  stemmenJa = 0;
  stemmenNee = 0;
  basisJa = 0;
  basisNee = 0;
  bewaar();
  toonBalken();
  stuurTerug();
}

void paginaReset() {
  stemmenJa = 0;
  stemmenNee = 0;
  basisJa = 0;
  basisNee = 0;
  bewaar();
  toonBalken();
  stuurTerug();
}

void paginaCsv() {
  String csv = "dag;vraag;ja;nee\n" + historiek +
               "vandaag;" + vraag + ";" + String(stemmenJa) + ";" + String(stemmenNee) + "\n";
  server.sendHeader("Content-Disposition", "attachment; filename=stembus.csv");
  server.send(200, "text/csv", csv);
}

// elke andere vraag van de gsm (ook de internetcontrole) gaat naar de stembus-pagina
void paginaOnbekend() {
  server.sendHeader("Location", String("http://") + SITE_NAAM + "/");
  server.send(302, "text/plain", "");
}

// ================= opstarten =================
void setup() {
  Serial.begin(115200);
  pinMode(SENSOR_JA, INPUT_PULLUP);
  pinMode(SENSOR_NEE, INPUT_PULLUP);
  pinMode(RESET_KNOP, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(SENSOR_JA), straalJaGebroken, FALLING);
  attachInterrupt(digitalPinToInterrupt(SENSOR_NEE), straalNeeGebroken, FALLING);

  stripJa.begin();
  stripNee.begin();
  stripJa.setBrightness(30);    // laag houden zolang alles op 3V3 werkt
  stripNee.setBrightness(30);

  geheugen.begin("stembus", false);
  stemmenJa  = geheugen.getInt("ja", 0);
  stemmenNee = geheugen.getInt("nee", 0);
  basisJa    = geheugen.getInt("bja", 0);
  basisNee   = geheugen.getInt("bnee", 0);
  if (basisJa > stemmenJa || basisNee > stemmenNee) { basisJa = 0; basisNee = 0; }
  vraag      = geheugen.getString("vraag", "Vraag van de dag");
  historiek  = geheugen.getString("hist", "");
  toonBalken();

  WiFi.mode(WIFI_AP);
  WiFi.softAP(WIFI_NAAM, WIFI_WACHTWOORD, 6);
  WiFi.setTxPower(WIFI_POWER_8_5dBm);           // minder stroompieken = minder herstarten
  dns.start(53, "*", WiFi.softAPIP());          // elke naam (ook boektopia.stembus) wijst naar de stembus
  MDNS.begin("stembus");                         // extra: stembus.local werkt ook
  MDNS.addService("http", "tcp", 80);

  server.on("/", paginaHoofd);
  server.on("/vraag", HTTP_POST, paginaVraag);
  server.on("/nieuw", HTTP_POST, paginaNieuweDag);
  server.on("/reset", HTTP_POST, paginaReset);
  server.on("/csv", paginaCsv);
  server.on("/bordje.svg", [](){ stuurSvg(SVG_BORDJE); });
  server.on("/ja.svg",     [](){ stuurSvg(SVG_JA); });
  server.on("/nee.svg",    [](){ stuurSvg(SVG_NEE); });
  server.on("/ja-desktop.svg",  [](){ stuurSvg(SVG_JA_DESKTOP); });
  server.on("/nee-desktop.svg", [](){ stuurSvg(SVG_NEE_DESKTOP); });
  server.on("/logo.svg",   [](){ stuurSvg(SVG_LOGO); });
  server.on("/header.svg", [](){ stuurSvg(SVG_HEADER); });
  server.on("/footer.svg", [](){ stuurSvg(SVG_FOOTER); });
  server.on("/achtergrond.svg", [](){ stuurSvg(SVG_ACHTERGROND); });
  server.onNotFound(paginaOnbekend);
  server.begin();
  Serial.printf("Wifi klaar: verbind met %s en surf naar http://%s\n", WIFI_NAAM, SITE_NAAM);
}

void loop() {
  dns.processNextRequest();
  server.handleClient();

  if (signaalJa) {
    signaalJa = false;
    if (millis() - laatsteJa > 300) {      // één kaartje = één stem
      laatsteJa = millis();
      stemmenJa++;
      bewaar();
      toonBalken();
    }
  }
  if (signaalNee) {
    signaalNee = false;
    if (millis() - laatsteNee > 300) {
      laatsteNee = millis();
      stemmenNee++;
      bewaar();
      toonBalken();
    }
  }

  // BOOT 3 seconden = teller op 0 zonder te bewaren (noodknop)
  if (digitalRead(RESET_KNOP) == LOW) {
    if (resetStart == 0) resetStart = millis();
    if (millis() - resetStart > 3000) {
      stemmenJa = 0;
      stemmenNee = 0;
      basisJa = 0;
      basisNee = 0;
      bewaar();
      toonBalken();
      resetStart = 0;
      while (digitalRead(RESET_KNOP) == LOW) delay(10);
    }
  } else {
    resetStart = 0;
  }
}