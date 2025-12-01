require('dotenv').config();
const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// === FIX: serve file CSS, JS, HTML ===
app.use(express.static(__dirname));


// ==============================================
// KONFIGURASI DAN KONEKSI DATABASE MYSQL
// ==============================================

// GANTI 4 NILAI INI DENGAN KREDENSIAL MYSQL ASLI ANDA
const dbConfig = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME
};

let db;

async function connectDB() {
    try {
        // Buat koneksi ke database
        db = await mysql.createConnection(dbConfig);
        console.log("MySQL Database connected successfully.");

        // Buat tabel jika belum ada (menggunakan sintaks MySQL)
        await db.execute(`
            CREATE TABLE IF NOT EXISTS guests (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nama VARCHAR(255),
                nik VARCHAR(255),
                gender VARCHAR(50)
            )
        `);
    } catch (err) {
        // Tampilkan error dan HENTIKAN server jika koneksi database gagal
        console.error("CRITICAL: Database connection failed:", err.message);
        process.exit(1); 
    }
}

connectDB();


// ======================
// CRUD API ENDPOINTS (Menggunakan ASYNC/AWAIT)
// ======================

// GET semua tamu
app.get("/api/guests", async (req, res) => {
    try {
        // db.execute mengembalikan [rows, fields]
        const [rows] = await db.execute("SELECT * FROM guests");
        res.json(rows);
    } catch (err) {
        console.error("GET /api/guests error:", err);
        res.status(500).json({ error: "Failed to fetch guests" });
    }
});

// POST tambah tamu
app.post("/api/guests", async (req, res) => {
    const { nama, nik, gender } = req.body;

    try {
        // Parameter dilewatkan sebagai array
        const [result] = await db.execute(
            "INSERT INTO guests (nama, nik, gender) VALUES (?, ?, ?)",
            [nama, nik, gender]
        );
        res.json({ id: result.insertId }); // MySQL menggunakan insertId
    } catch (err) {
        console.error("POST /api/guests error:", err);
        res.status(500).json({ error: "Failed to add guest" });
    }
});

// PUT update tamu
app.put("/api/guests/:id", async (req, res) => {
    const { id } = req.params;
    const { nama, nik, gender } = req.body;

    try {
        const [result] = await db.execute(
            "UPDATE guests SET nama=?, nik=?, gender=? WHERE id=?",
            [nama, nik, gender, id]
        );
        res.json({ updated: result.changedRows }); // MySQL menggunakan changedRows
    } catch (err) {
        console.error("PUT /api/guests/:id error:", err);
        res.status(500).json({ error: "Failed to update guest" });
    }
});

// DELETE tamu
app.delete("/api/guests/:id", async (req, res) => {
    const { id } = req.params;

    try {
        const [result] = await db.execute("DELETE FROM guests WHERE id=?", [id]);
        res.json({ deleted: result.affectedRows }); // MySQL menggunakan affectedRows
    } catch (err) {
        console.error("DELETE /api/guests/:id error:", err);
        res.status(500).json({ error: "Failed to delete guest" });
    }
});

// Route tampilan HTML
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "app.html"));
});

// ======================
// SERVER START
// ======================
app.listen(3000,"0.0.0.0", () => {
    console.log("Server running on http://localhost:3000");
});
