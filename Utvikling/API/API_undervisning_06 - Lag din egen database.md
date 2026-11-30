# Lag din egen database
Til nå har vi brukt eksisterende databaser som eksempler, men som vi allerede vet fra kapittelet om SQL er det fullt mulig å sette opp egne databaser. I denne fila skal vi gå steg for steg gjennom prosessen med å sette opp en elevdatabase med følgende inndeling:

```mermaid
erDiagram
    KLASSER ||--o{ ELEVER : "har"
    ELEVER ||--o{ BILDER : "har"

    KLASSER {
        int klasse_id PK
        string navn
    }
    ELEVER {
        int elev_id PK
        string fornavn
        string etternavn
        int klasse_id FK
    }
    BILDER {
        int bilde_id PK
        string bilde_path
        int elev_id FK
    }
```

Diagrammet viser tre tabeller:

- **klasser** – hver klasse har en unik `klasse_id` og et navn, for eksempel «2IMA».
- **elever** – hver elev hører til én klasse gjennom fremmednøkkelen `klasse_id`. En klasse kan ha mange elever.
- **bilder** – hvert bilde hører til én elev gjennom fremmednøkkelen `elev_id`. Selve bildefila ligger ikke i databasen. Vi lagrer bare stien til fila i `bilde_path`, for eksempel `bilder/ola_nordmann.jpg`. En elev kan ha flere bilder.

## Steg 1: Opprett databasen
Åpne pgAdmin og logg inn med brukernavn og passord.

1. Høyreklikk på **Databases** og velg **Create → Database…**

![Bilde som viser hvordan en lager ny database i pgAdmin 4](../../Bilder/API/API_pgAdmin_nyDatabase.png)

2. Skriv `elevdatabase` i feltet **Database**. La **Owner** stå som `postgres`.
3. Trykk **Save**.

Databasen `elevdatabase` dukker nå opp i lista under **Databases**. Den er foreløpig tom.

## Steg 2: Åpne Query Tool
Vi kunne laget tabellene ved å klikke oss gjennom skjemaene i pgAdmin, men det er både raskere og tryggere å skrive SQL. Da ser vi nøyaktig hva som skjer, og vi kan lagre koden og kjøre den på nytt senere.

1. Klikk på `elevdatabase` i menyen slik at den blir markert.
2. Velg **Tools → Query Tool** i menyen øverst.

![Bilde som viser hvordan en starter opp QueryTool for en database i pgAdmin 4](../../Bilder/API/API_pgAdmin_QueryTool.png)

> **Viktig:** Sjekk at det står `elevdatabase` i fanen til Query Tool. Hvis det står `postgres` der, er du koblet til feil database, og tabellene havner på feil sted.

## Steg 3: Lag tabellene
Skriv inn koden under i Query Tool og kjør den med **F5** eller ▶-knappen.

```sql
CREATE TABLE klasser (
    klasse_id SERIAL PRIMARY KEY,
    navn      VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE elever (
    elev_id   SERIAL PRIMARY KEY,
    fornavn   VARCHAR(50) NOT NULL,
    etternavn VARCHAR(50) NOT NULL,
    klasse_id INTEGER NOT NULL REFERENCES klasser(klasse_id)
);

CREATE TABLE bilder (
    bilde_id   SERIAL PRIMARY KEY,
    bilde_path VARCHAR(255) NOT NULL,
    elev_id    INTEGER NOT NULL REFERENCES elever(elev_id) ON DELETE CASCADE
);
```

Hva betyr koden?

- `SERIAL PRIMARY KEY` – databasen gir hver rad et unikt nummer automatisk (1, 2, 3 …). Vi trenger altså aldri å finne på id-er selv.
- `VARCHAR(50)` – tekst med inntil 50 tegn. Dette er det som står som `string` i diagrammet over.
- `NOT NULL` – feltet må fylles ut. En elev uten fornavn blir ikke godtatt.
- `UNIQUE` – to klasser kan ikke ha samme navn.
- `REFERENCES klasser(klasse_id)` – dette er fremmednøkkelen. Den sørger for at en elev bare kan høre til en klasse som faktisk finnes.
- `ON DELETE CASCADE` – hvis en elev slettes, slettes bildene til eleven automatisk. Ellers ville vi sittet igjen med bilder som ikke hører til noen.

**Rekkefølgen er viktig.** `elever` peker på `klasser`, og `bilder` peker på `elever`. En tabell kan ikke peke på noe som ikke finnes ennå, så vi må lage `klasser` først og `bilder` sist.

For å se de nye tabellene i menyen, høyreklikk på **elevdatabase → Schemas → public → Tables** og velg **Refresh**.

![Bilde av hvordan koden ser ut i pgAdmin og hvor en skal trykk Execute](../../Bilder/API/API_pgAdmin_nyeTabellerElevdatabase.png)

> **Tips:** Bruk bare små bokstaver i navn på tabeller og kolonner. PostgreSQL gjør om alle navn til små bokstaver med mindre de står i anførselstegn. Lager du en tabell som heter `Elever` via skjemaene i pgAdmin, må du skrive `"Elever"` med anførselstegn i alle spørringer etterpå.

## Steg4: Legg inn testdata
En tom database er vanskelig å teste, så vi legger inn noen klasser, elever og bilder. Slett koden i Query Tool, skriv inn denne og kjør den:

```sql
INSERT INTO klasser (navn) VALUES
    ('2IM'),
    ('2SR');

INSERT INTO elever (fornavn, etternavn, klasse_id) VALUES
    ('Ola', 'Nordmann', 1),
    ('Kari', 'Nordmann', 1),
    ('Per', 'Hansen', 2);

INSERT INTO bilder (bilde_path, elev_id) VALUES
    ('bilder/ola_nordmann.jpg', 1),
    ('bilder/kari_nordmann.jpg', 2);
```

Legg merke til at vi ikke skriver inn `klasse_id`, `elev_id` eller `bilde_id` for de nye radene. Det ordner `SERIAL` for oss. Vi bruker bare id-ene når vi skal koble en rad til en annen tabell, for eksempel at Ola går i klasse 1 (`2IM`).

## Steg 5: Sjekk at alt henger sammen
Nå kan vi hente ut data fra alle tre tabellene i én spørring:

```sql
SELECT e.fornavn, e.etternavn, k.navn AS klasse, b.bilde_path
FROM elever e
JOIN klasser k ON e.klasse_id = k.klasse_id
LEFT JOIN bilder b ON b.elev_id = e.elev_id;
```

Resultatet skal se slik ut:
![Bilde av pgAdmin når en kjører JOIN kommandoen over](../../Bilder/API/API_pgAdmin_JOIN.png)

Per har ikke noe bilde, og får derfor `[null]` i kolonnen `bilde_path`. Det er derfor vi bruker `LEFT JOIN` mot `bilder`. En vanlig `JOIN` tar bare med rader som finnes i begge tabellene, og da ville Per forsvunnet helt fra resultatet.

## Steg 6: Test fremmednøkkelen
La oss se hva som skjer om vi prøver å legge inn en elev i en klasse som ikke finnes:

```sql
INSERT INTO elever (fornavn, etternavn, klasse_id) VALUES ('Test', 'Testesen', 99);
```

Du skal få en feilmelding som ligner på denne:

```
ERROR: insert or update on table "elever" violates foreign key constraint "elever_klasse_id_fkey"
DETAIL: Key (klasse_id)=(99) is not present in table "klasser".
```

Dette er akkurat det vi vil. Databasen nekter å lagre data som ikke henger sammen, så vi slipper å passe på dette selv i koden vår senere.

## Steg 7: Noter tilkoblingsinformasjonen
I neste fil skal vi lage et API i Node.js som snakker med denne databasen. Da trenger vi denne informasjonen:

| Innstilling | Verdi                                |
|-------------|--------------------------------------|
| host        | `localhost`                          |
| port        | `5432`                               |
| user        | `postgres`                           |
| password    | passordet du valgte ved installasjon |
| database    | `elevdatabase`                       |

Porten `5432` er standard for PostgreSQL. Hvis du valgte en annen port da du installerte, finner du den ved å høyreklikke på serveren i pgAdmin og velge **Properties → Connection**.

Databasen er nå klar. I neste fil, *Lag ditt eget API mot databasen*, kobler vi oss til den fra Express.

## Oppgaver
1. Lag en ny database som du kaller "bybrukerdatabase" med tabellene: bruker, by og profilbilde:
    - Tabellen byer skal inneholde id, navn på by og navn på Borgermester
    - Tabellen bruker skal inneholde id, fornavn, etternavn, e-post og by_id (fremmednøkkel)
    - Tabellen profilbilde skal inneholde id, bilde_path og bruker_id (fremmednøkkel)

2. Legg så inn informasjon om 3 byer (ekte eller fiktive), 5 brukere (fiktive) og 3 profilbilder (fiktive)
3. Skriv en JOIN-statement som viser alle brukere med navnet på hvilken by de kommer fra
