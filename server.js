const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve file frontend
app.use(express.static(__dirname));

// Database
const db = new sqlite3.Database("database.db", (err) => {
  if (err) return console.error(err);
  console.log("Database connected.");
});

// Buat tabel jika belum ada
db.run(`
  CREATE TABLE IF NOT EXISTS guests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nama TEXT,
    nik TEXT,
    gender TEXT
  )
`);

// ======================
// CRUD API
// ======================

// GET semua tamu
app.get("/api/guests", (req, res) => {
  db.all("SELECT * FROM guests", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err });
    res.json(rows);
  });
});

// POST tambah tamu
app.post("/api/guests", (req, res) => {
  const { nama, nik, gender } = req.body;

  db.run(
    "INSERT INTO guests (nama, nik, gender) VALUES (?, ?, ?)",
    [nama, nik, gender],
    function (err) {
      if (err) return res.status(500).json({ error: err });
      res.json({ id: this.lastID });
    }
  );
});

// PUT update tamu
app.put("/api/guests/:id", (req, res) => {
  const { id } = req.params;
  const { nama, nik, gender } = req.body;

  db.run(
    "UPDATE guests SET nama=?, nik=?, gender=? WHERE id=?",
    [nama, nik, gender, id],
    function (err) {
      if (err) return res.status(500).json({ error: err });
      res.json({ updated: this.changes });
    }
  );
});

// DELETE tamu
app.delete("/api/guests/:id", (req, res) => {
  const { id } = req.params;

  db.run("DELETE FROM guests WHERE id=?", id, function (err) {
    if (err) return res.status(500).json({ error: err });
    res.json({ deleted: this.changes });
  });
});

// Route tampilan HTML
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "app.html"));
});

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
