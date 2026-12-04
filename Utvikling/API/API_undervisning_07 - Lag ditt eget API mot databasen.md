# Lag ditt eget API mot databasen
I forrige fil laget vi `elevdatabase` i PostgreSQL. Nå skal vi lage et API i Express som snakker med databasen. API-et skal kunne:

- vise alle klasser
- vise alle elever
- legge til en ny elev
- slette en elev

Legg merke til hvordan rollene fordeler seg. Nettleseren (eller Postman) er **klient** og spør serveren vår. Serveren vår er **klient** når den spør databasen, og **server** når den svarer nettleseren. Det er samme mønster som i PokéDex-en, bare at vi nå spør vår egen database i stedet for PokeAPI.

```mermaid
flowchart LR
    A[Nettleser / Postman] -- "GET /elever" --> B[Express-server]
    B -- SQL-spørring --> C[(PostgreSQL)]
    C -- rader --> B
    B -- JSON --> A
```

## Filstruktur
Sett opp mappestrukturen din slik:
```
elev-api/
├── server.js
└── .env
```

Gå til terminalen og "stå" i mappa `elev-api`. Skriv inn:
```
npm init -y
npm install express pg
```

`express` kjenner du fra før. `pg` er pakken som lar Node.js snakke med PostgreSQL.

## Hemmelig passord i .env
Serveren trenger passordet til databasen. Passord skal aldri stå rett i koden, for koden blir ofte delt med andre, for eksempel på GitHub. Vi legger det derfor i ei egen fil som heter `.env` og alt du trenger å skrive i den er:

```
DB_PASSORD=passordet_ditt_her
```

Bytt ut `passordet_ditt_her` med passordet til brukeren `postgres` (det samme som du brukte i pgAdmin). Ikke bruk mellomrom rundt `=`. I mitt tilfelle var passordet til postgres 1234, og derfor skriver jeg:

```
DB_PASSORD=1234
```

I koden henter vi passordet med `process.env.DB_PASSORD`. For at Node.js skal lese `.env`-fila, starter vi serveren slik:
```
node --env-file=.env server.js
```

> **OBS!** Bruker du Git, må du lage ei fil som heter `.gitignore` og skrive `.env` og `node_modules` i den. Da blir passordet ditt ikke lastet opp. (Dette er ikke farlig på teststadiet vi er på nå, men viktig å huske på når du lager ordentlige applikasjoner).

## Serveren
Lag ei fil som heter `server.js`. Alle eksemplene nedover skal inn i server.js i rekkefølge og vi starter slik:
```javascript
const express = require("express");
const { Pool } = require("pg");

const app = express();
const port = 8080;
```
De to første linjene sier at vi skal bruke express og pg, slik at vi får tilgang på alt vi trenger.
Linje 4 brukes for å lage en express app og linje 5 sier hvilken port API-et vårt skal kjøre på.

Etter disse linjene må vi fortelle appen hva den kan forvente fremover og da må vi skrive følgende:

```javascript
// Gjør at serveren forstår JSON som blir sendt til den (trengs for POST)
app.use(express.json());

// Tilkoblingen til databasen. Verdiene er de du noterte i siste steg i forrige fil
const pool = new Pool({
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: process.env.DB_PASSORD,
    database: "elevdatabase"
});
```
Her henter vi passordet fra .env-fila istedenfor å skrive inn passordet vårt direkte. Dette gjør vi for å holde passordet skjult når vi laster opp filene våre til Github.

### Endepunkt

Nå har vi skrevet alt "forarbeidet" til selve API'et. Vi kan nå begynne å skrive endepunktene. Endepunkter er ferdiglagde veier der API'et snakker med databasen og henter ut informasjon. Endepunktene inneholder derfor en del SQL og det kan være lurt å repetere litt SQL før du begynner rett på.

Alle endepunkt er relatert til én av bokstavene i CRUD (Create Read Update Delete). Til nå har vi stort sett brukt Read-endepunkt (GET), men nå skal vi lage et API med mulighet for å bruke tre av de fire funksjonene (vi utsetter UPDATE til senere)

#### GET klasser
Det første endepunktet vi skal lage er et READ-endepunkt hvor vi henter ut alle klasser. Dette gjør vi ved å lage en app.get()-funksjon som henter ut fra tabellen ``klasser``:

```javascript
// Endepunkt: GET /klasser
app.get("/klasser", async (req, res) => {
    const resultat = await pool.query("SELECT klasse_id, navn FROM klasser");
    res.json(resultat.rows);
});
```

Her ser du at vi sender inn en SQL-query (spørring) til databasen og ber den velge klasse_id og navn fra tabellen klasser.

#### GET alle elever
Det andre endepunktet vi skal lage er enda et READ-endepunkt hvor vi henter ut alle elever. Dette gjør vi ved å lage en app.get()-funksjon som henter ut fra tabellen `elever`

```javascript
// Endepunkt: GET /elever
app.get("/elever", async (req, res) => {
    const resultat = await pool.query(`
        SELECT e.elev_id, e.fornavn, e.etternavn, k.navn AS klasse
        FROM elever e
        JOIN klasser k ON e.klasse_id = k.klasse_id
        ORDER BY e.etternavn, e.fornavn
    `);
    res.json(resultat.rows);
});
```

#### GET spesifikk elev
Når vi skriver GET-funksjoner kan vi legge til en verdi i adressa (`:id`). I dette eksempelet vil vi lage et endepunkt som henter ut en spesifikk elev ut fra ID:
```javascript
// Endepunkt: GET /elever/1
app.get("/elever/:id", async (req, res) => {
    const id = req.params.id;
    const elevResultat = await pool.query(`SELECT elev_id, fornavn, etternavn FROM elever WHERE elev_id = $1`, [id]);
    const elev = elevResultat.rows[0];
    res.json(elev);
});
```
1. Første linje i funksjonen henter ut id'en som er skrevet inn i adressa til endepunktet (for eksempel vil GET /elever/1 hente eleven med ID=1 osv.)
2. Den andre linja er selve spørringen mot databasen. Sørg for at du forstår SQL'en. ``$1`` betyr at her skal vi sette inn en verdi. Verdien skriver vi etterpå som `[id]`. Dette gjør vi for å unngå noe som heter SQL-injeksjon og som er et stort sikkerhetsproblem.
3. Den tredje linja i funksjonen henter ut første elev som har kommet tilbake fra spørringen.
4. Den siste linja gir resultatet tilbake som json.

#### POST-elever
Vi har nå gått gjennom mange GET-endepunkter hvor vi henter ut informasjon fra tabellene. Nå vil vi lage endepunkter hvor vi kan legge inn nye elever.

Slik dette fungerer er at når noen prøver å POST'e til adressa `/elever` vil funksjonen nedenfor bli kjørt.

```javascript
// Endepunkt: POST /elever
app.post("/elever", async (req, res) => {
    const { fornavn, etternavn, klasse_id } = req.body || {}; // "|| {}" gjør at vi ikke krasjer hvis det ikke ble sendt med noe JSON

    if (!fornavn || !etternavn || !klasse_id) {
        return res.status(400).json({ feil: "Du må sende med fornavn, etternavn og klasse_id" });
    }

    const resultat = await pool.query(
        "INSERT INTO elever (fornavn, etternavn, klasse_id) VALUES ($1, $2, $3) RETURNING *",
        [fornavn, etternavn, klasse_id]
    );
    // 201 betyr "Created": noe nytt ble laget
    res.status(201).json(resultat.rows[0]);
});
```
Den første linja i funksjonen sier at i req.body regner vi med at vi finner: `fornavn`, `etternavn` og `klasse_id` og henter dem ut.

Den tredje linja er en if-test som sjekker at det ble gitt inn fornavn, etternavn og klasse_id når API'et ble kalt. 

Deretter kommer selve spørringen i linja som starter med `const resultat = await...`. Her ser dere at i SQL-kommandoen står det: INSERT INTO. Dette kjenner vi igjen som en måte å lage nye rader i en tabell. Legg merke til `VALUES ($1, $2, $3)`.

Den siste linja gir status 201 og viser resultatet.

#### DELETE elever
> **OBS!** Nå skal vi lære å fjerne noe direkte fra databasen. Husk at dette er endelig og vi har ingen backup. Er noe slettet, er det borte.

Det siste vi skal gjøre er å slette elever. Også her trenger vi ID'en til eleven vi skal slette:

```javascript
// Endepunkt: DELETE /elever/1
app.delete("/elever/:id", async (req, res) => {
    const id = req.params.id;

    const resultat = await pool.query(
        "DELETE FROM elever WHERE elev_id = $1 RETURNING *",
        [id]
    );

    const elev = resultat.rows[0];
    res.json({ melding: `Slettet ${elev.fornavn} ${elev.etternavn}` });
});
```
Klarer du å forstå denne koden selv? Gjør et forsøk!

----------

Til slutt legger vi til:

```javascript
app.listen(port, async () => {
    console.log(`Elev-API-et kjører på http://localhost:${port}`);

    // Sjekk med en gang at vi får kontakt med databasen
    try {
        await pool.query("SELECT 1");
        console.log("Koblet til databasen");
    } catch (error) {
        console.error("Fikk ikke kontakt med databasen:", error.message);
    }
});
```
og så er server.js ferdig.

Koden i sin helhet skal nå se slik ut:

```javascript
const express = require("express");
const { Pool } = require("pg");

const app = express();
const port = 8080;

// Gjør at serveren forstår JSON som blir sendt til den (trengs for POST)
app.use(express.json());

// Tilkoblingen til databasen. Verdiene er de du noterte i siste steg i forrige fil
const pool = new Pool({
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: process.env.DB_PASSORD,
    database: "elevdatabase"
});

// Endepunkt: GET /klasser
app.get("/klasser", async (req, res) => {
    const resultat = await pool.query("SELECT klasse_id, navn FROM klasser");
    res.json(resultat.rows);
});

// Endepunkt: GET /elever
app.get("/elever", async (req, res) => {
    const resultat = await pool.query(`
        SELECT e.elev_id, e.fornavn, e.etternavn, k.navn AS klasse
        FROM elever e
        JOIN klasser k ON e.klasse_id = k.klasse_id
        ORDER BY e.etternavn, e.fornavn
    `);
    res.json(resultat.rows);
});

// Endepunkt: GET /elever/1
app.get("/elever/:id", async (req, res) => {
    const id = req.params.id;
    const elevResultat = await pool.query(`SELECT elev_id, fornavn, etternavn FROM elever WHERE elev_id = $1`, [id]);
    const elev = elevResultat.rows[0];
    res.json(elev);
});

// Endepunkt: POST /elever
app.post("/elever", async (req, res) => {
    const { fornavn, etternavn, klasse_id } = req.body || {}; // "|| {}" gjør at vi ikke krasjer hvis det ikke ble sendt med noe JSON

    if (!fornavn || !etternavn || !klasse_id) {
        return res.status(400).json({ feil: "Du må sende med fornavn, etternavn og klasse_id" });
    }

    const resultat = await pool.query(
        "INSERT INTO elever (fornavn, etternavn, klasse_id) VALUES ($1, $2, $3) RETURNING *",
        [fornavn, etternavn, klasse_id]
    );
    // 201 betyr "Created": noe nytt ble laget
    res.status(201).json(resultat.rows[0]);
});

// Endepunkt: DELETE /elever/1
app.delete("/elever/:id", async (req, res) => {
    const id = req.params.id;

    const resultat = await pool.query(
        "DELETE FROM elever WHERE elev_id = $1 RETURNING *",
        [id]
    );

    const elev = resultat.rows[0];
    res.json({ melding: `Slettet ${elev.fornavn} ${elev.etternavn}` });
});

app.listen(port, async () => {
    console.log(`Elev-API-et kjører på http://localhost:${port}`);

    // Sjekk med en gang at vi får kontakt med databasen
    try {
        await pool.query("SELECT 1");
        console.log("Koblet til databasen");
    } catch (error) {
        console.error("Fikk ikke kontakt med databasen:", error.message);
    }
});
```
Du er nå nesten klar til å starte serveren, men før det må du sjekke at:

1. **PostgreSQL-serveren er i gang.** API-et kan ikke hente noe fra databasen hvis databaseserveren ikke kjører. Den enkleste måten å sjekke det på er å åpne pgAdmin og klikke på **Servers → PostgreSQL 18**. Får du opp **Databases** uten feilmelding, kjører serveren.
    - På Windows starter PostgreSQL vanligvis av seg selv når PC-en starter. Hvis den ikke gjør det: trykk på Windows-tasten, skriv `Tjenester` (eller `services.msc`), finn `postgresql-x64-18` (eller tilsvarende), høyreklikk og velg **Start**.
    - På Mac starter du den fra Postgres.app, eller med `brew services start postgresql` hvis du installerte med Homebrew.
2. **Du står i rett mappe i terminalen.** Terminalen må stå i samme mappe som `server.js` og `.env`.
3. **Du har installert pakkene.** Du må ha kjørt `npm install express pg` i denne mappa, slik at mappa `node_modules` finnes.
4. **Fila `.env` finnes** og inneholder passordet ditt.

For å starte dette API'et må du lage ei fil som heter server.js, lime inn koden ovenfor og så skrive følgende i terminalen:

```
node --env-file=.env server.js
```

Når serveren kjører, skal du se dette i terminalen:
```
Elev-API-et kjører på http://localhost:8080
Koblet til databasen
```

Terminalen blir ikke ferdig, for serveren står og venter på forespørsler. Du stopper den med `Ctrl + C`. Husk at du må stoppe og starte serveren på nytt hver gang du har gjort endringer i `server.js`.

Gå til `http://localhost:8080/elever` i nettleseren. Ser du de tre elevene som JSON?

### Hvis noe går galt
| Feilmelding                                            | Hva er galt                                                                                  |
|--------------------------------------------------------|----------------------------------------------------------------------------------------------|
| `Cannot find module 'pg'`                              | Du har ikke kjørt `npm install express pg`, eller du står i feil mappe.                      |
| `.env: not found`                                      | Fila `.env` mangler, eller den ligger ikke i samme mappe som `server.js`.                    |
| `password authentication failed for user "postgres"`   | Feil passord i `.env`.                                                                       |
| `connect ECONNREFUSED 127.0.0.1:5432`                  | PostgreSQL kjører ikke, eller den bruker en annen port.                                      |
| `database "elevdatabase" does not exist`               | Databasen har et annet navn. Sjekk i pgAdmin.                                                |
| `relation "elever" does not exist`                     | Tabellene ble laget i feil database. Se steg 2 i forrige fil.                                |

> **Faktaboks: Ferdig kode**
>
> Den ferdige koden ligger i [elev_API/server.js](elev_API/server.js). Du kan teste API-et derfra hvis du vil se at alt virker før du skriver koden selv. Mappa inneholder bare `server.js`, så før du starter må du:
>
> 1. Åpne mappa `elev_API` i terminalen.
> 2. Kjøre `npm install express pg`.
> 3. Lage ei `.env`-fil med passordet ditt, slik som beskrevet over.
> 4. Sjekke at PostgreSQL-serveren er i gang og at du har laget `elevdatabase` fra forrige fil.
> 5. Starte serveren med `node --env-file=.env server.js`.

La oss gå gjennom de viktigste delene av server.js.

### Tilkoblingen
```javascript
const pool = new Pool({ ... });
```
En `Pool` er en samling tilkoblinger til databasen som serveren kan gjenbruke. Det tar litt tid å åpne en ny tilkobling, så i stedet for å koble til og fra hver gang noen spør, låner serveren en ledig tilkobling fra poolen og leverer den tilbake etterpå. Dette ordner `pg` for oss.

### Spørringer
```javascript
const resultat = await pool.query("SELECT klasse_id, navn FROM klasser");
res.json(resultat.rows);
```
`pool.query()` sender SQL til databasen og venter på svaret. Svaret er et objekt der `resultat.rows` er en liste med radene vi fikk tilbake. Hver rad er et JavaScript-objekt, for eksempel `{ klasse_id: 1, navn: "2IM" }`. Lista kan vi sende rett videre som JSON.

SQL-en er nøyaktig den samme som du skrev i Query Tool i pgAdmin. Et godt triks er derfor å teste spørringen i pgAdmin først, og lime den inn i koden når den virker.

### SQL-injeksjon
```javascript
pool.query("SELECT ... WHERE elev_id = $1", [id]);
```
Når en spørring skal inneholde en verdi fra brukeren, skriver vi `$1`, `$2` og så videre i SQL-en, og sender selve verdiene i en liste som andre argument. `$1` blir byttet ut med det første elementet i lista, `$2` med det andre, og så videre.

Hvorfor ikke bare lime verdien rett inn i teksten? Se på denne koden:
```javascript
// FARLIG! Ikke gjør dette
pool.query(`SELECT * FROM elever WHERE fornavn = '${navn}'`);
```
Hvis brukeren skriver `' OR '1'='1` som navn, blir spørringen:
```sql
SELECT * FROM elever WHERE fornavn = '' OR '1'='1'
```
`'1'='1'` er alltid sant, så nå får brukeren ut alle elevene. Med litt mer kreativitet kan en bruker også slette tabeller. Dette kalles **SQL-injeksjon**, og det er et av de vanligste sikkerhetshullene på nettet. Med plassholdere sender `pg` verdiene adskilt fra SQL-en, og databasen behandler dem alltid som data, aldri som kode.

**Regel:** Alt som kommer fra brukeren (`req.params`, `req.query`, `req.body`) skal inn via plassholdere.

### Statuskoder
API-et svarer med ulike statuskoder avhengig av hva som skjer:

| Kode | Betyr                 | Når bruker vi den                                  |
|------|-----------------------|----------------------------------------------------|
| 200  | OK                    | Alt gikk bra (standard, trenger ikke skrives)      |
| 201  | Created               | En ny elev ble lagt til                            |
| 400  | Bad Request           | Klienten sendte noe feil, for eksempel en elev uten etternavn |
| 404  | Not Found             | Adressa finnes ikke, for eksempel `/hei` (dette ordner Express selv) |
| 500  | Internal Server Error | Noe gikk galt hos oss eller i databasen (dette ordner også Express selv) |

Legg merke til at vi bare har skrevet `200`, `201` og `400` i koden vår. `404` og `500` sender Express automatisk. Hvis databasen gir en feilmelding, skriver Express feilen i terminalen og svarer klienten med `500`. Serveren fortsetter likevel å kjøre.

### RETURNING *
```sql
INSERT INTO elever (...) VALUES (...) RETURNING *
```
Vanligvis gir `INSERT` og `DELETE` ingen rader tilbake. Med `RETURNING *` får vi raden som ble lagt til eller slettet. Det er nyttig ved `INSERT`, for da får vi vite hvilken `elev_id` databasen ga den nye eleven.

## Test API-et i Postman (Dere har ikke lært Postman ennå - hopp over denne delen)
Nettleseren kan bare sende `GET`. For å teste `POST` og `DELETE` bruker vi Postman.

**Hent én elev**
- Metode: `GET`
- URL: `http://localhost:8080/elever/1`

Du skal få Ola tilbake.

**Legg til en elev**
- Metode: `POST`
- URL: `http://localhost:8080/elever`
- Gå til fanen **Body**, velg **raw** og **JSON** i nedtrekksmenyen, og skriv:
```json
{
    "fornavn": "Lise",
    "etternavn": "Berg",
    "klasse_id": 2
}
```
Du skal få statuskoden `201 Created` og den nye eleven tilbake, med en `elev_id` databasen har valgt.

**Slett en elev**
- Metode: `DELETE`
- URL: `http://localhost:8080/elever/4` (bruk id-en Lise fikk)

## Oppgaver

Velg en av disse 2 versjonene for oppgave 1:

**Oppgave 1: Lag server.js for bybrukerdatabasen fra forrige fil**
Lag server.js for bybrukerdatabase og sett den opp med tilsvarende endepunkt som i denne oppgaven. (GET byer, GET brukere, GET brukere/:id, POST brukere, DELETE brukere/:id). Du får ikke bruke KI til denne oppgaven.


**Oppgave 1: Forklar koden**
Bruk OBS til å spille inn en film hvor du forklarer `server.js` og send til læreren. Husk å forklare hvorfor vi bruker `$1` i stedet for å lime verdien rett inn i SQL-en.

**Oppgave 2: Feil input**
Lag elever-databasen og elev-apiet slik det er beskrevet her og i forrige oppgave.

Prøv disse i nettleseren. Hvilken statuskode får du, og hvilken del av koden i `server.js` er det som sender svaret? (Statuskoden finner du i fanen **Network** i utviklerverktøyene, `F12`.)
- `GET /elever/abc`
- `GET /elever/999`
- `GET /hei`

Får du en statuskode som ingen av linjene i `server.js` sender? Hvem sendte den da? Se i terminalen.

Har du lært Postman, kan du også prøve:
- `POST /elever` med `"klasse_id": 99`
- `POST /elever` uten `etternavn`
- `DELETE /elever/999`
