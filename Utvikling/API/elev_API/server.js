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
    database: "elevdatabase"   //beskjed til Eirik: Du kalte din database elevdatabase_API og må oppdatere her om ting ikke fungerer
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