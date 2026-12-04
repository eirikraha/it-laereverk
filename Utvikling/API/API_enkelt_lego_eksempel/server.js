const express = require("express");
const { Pool } = require("pg");

const app = express();
const port = 8080;

app.use(express.json());

// Tilkoblingen til databasen. Verdiene er de du noterte i siste steg i forrige fil
const pool = new Pool({
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: process.env.DB_PASSORD,
    database: "legodatabase"
});

// Define a route for GET requests to the root URL
app.get('/', (req, res) => {
  res.send('Hello World from Express!');
});

//CRUD = Create, Read, Update, Delete
//READ - Hent alle legobrikker
app.get('/legobrikker', async (req, res) => {
    const resultat = await pool.query("SELECT * FROM legobrikker");
    res.json(resultat.rows);
});

//DELETE - Slett en legobrikke basert på ID
app.delete('/legobrikker/:id', async (req, res) => {
    const id = req.params.id;
    const resultat = await pool.query("DELETE FROM legobrikker WHERE legobrikkerid = $1", [id]);
    res.json({ message: `Lego-brikke med ID ${id} er slettet.` });
});

//CREATE - Legg til en ny legobrikke
app.post('/legobrikker', async (req, res) => {
    const { brickID, fargeID, x_studs, y_studs, z_height} = req.body;
    const resultat = await pool.query("INSERT INTO legobrikker (brickID, fargeID, x_studs, y_studs, z_height) VALUES ($1, $2, $3, $4, $5) RETURNING *", [brickID, fargeID, x_studs, y_studs, z_height]);
    res.json(resultat.rows[0]);
});


// Start the server
app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});