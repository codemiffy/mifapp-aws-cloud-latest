// ===================================================================
// IMPORTS DAN SETUP AWAL
// ===================================================================
require('dotenv').config();
const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const path = require("path");
// Menggunakan AWS SDK v2 untuk kompatibilitas yang lebih luas dengan contoh lama
const AWS = require('aws-sdk'); 

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Menyajikan file statis (HTML, CSS, JS frontend)
app.use(express.static(path.join(__dirname)));


// ===================================================================
// KONFIGURASI DAN KONEKSI DATABASE
// ===================================================================

// Ambil variabel lingkungan
const secretId = process.env.SECRET_ID; 
const region = process.env.AWS_REGION || 'us-east-1';
const portApp = process.env.PORT || 3000;

// Inisialisasi Secrets Manager Client
const secretsManager = new AWS.SecretsManager({ region });

// ===================================================================
// INSTANCE INFO (UNTUK DEMO ALB + ASG)
// ===================================================================

const http = require("http");

app.get("/api/instance-info", (req, res) => {
    const options = {
        host: "169.254.169.254",
        path: "/latest/meta-data/instance-id",
        timeout: 1000,
    };

    const request = http.get(options, (response) => {
        let data = "";
        response.on("data", chunk => data += chunk);
        response.on("end", () => {
            res.json({
                instanceId: data.trim()
            });
        });
    });

    request.on("error", () => {
        res.json({
            instanceId: "unknown (not EC2)"
        });
    });
});


let db;
let dbConfig = {}; 

/**
 * Mengambil kredensial koneksi (host, user, password, dbname) dari AWS Secrets Manager.
 * Menggunakan IAM Role EC2 untuk otentikasi.
 */
async function getDbCredentials() {
    try {
        if (!secretId) {
            console.error("CRITICAL: SECRET_ID tidak ditemukan di environment variables.");
            process.exit(1);
        }
        
        console.log(`[Secrets Manager] Mengambil kredensial untuk Secret ID: ${secretId}`);
        
        const data = await secretsManager.getSecretValue({ SecretId: secretId }).promise();
        
        if (data.SecretString) {
            const secret = JSON.parse(data.SecretString);

            // Perhatian: Diasumsikan Secrets Manager menyimpan SEMUA detail koneksi
            // Termasuk: host, username, password, dbname, port.
            dbConfig = {
                host: secret.host,
                user: secret.username,
                password: secret.password,
                database: secret.dbname, 
                port: secret.port || 3306 
            };
            console.log("[Secrets Manager] Kredensial database berhasil diambil.");
            return true;
        }
        return false;
    } catch (err) {
        // Ini adalah error kritis, terjadi jika IAM Role/Policy salah, atau VPC Endpoint gagal
        console.error("CRITICAL: Gagal mengambil kredensial dari Secrets Manager:");
        console.error("Penyebab: Periksa IAM Role (LabInstanceProfile), ARN Secret, dan VPC Endpoint.");
        console.error(err.message);
        process.exit(1); // Menghentikan server agar ASG tidak menganggap instance Healthy
    }
}


/**
 * Menginisialisasi koneksi database dan membuat tabel jika belum ada.
 */
async function connectDB() {
    // LANGKAH 1: Ambil kredensial
    const credentialsFetched = await getDbCredentials();
    if (!credentialsFetched) return; 
    
    // LANGKAH 2: Koneksi ke Database
    try {
        db = mysql.createPool({
        ...dbConfig,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
        });
        console.log("MySQL Database connected successfully.");

        // LANGKAH 3: Buat tabel jika belum ada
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
        console.error("CRITICAL: Database connection failed. Periksa Security Group dan konfigurasi RDS:");
        console.error(err.message);
        process.exit(1); 
    }
}

// Inisialisasi koneksi saat server dimulai
connectDB();

// ===================================================================
// CRUD API ENDPOINTS
// ===================================================================

// GET semua tamu
app.get("/api/guests", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ error: "Database not ready" });
        const [rows] = await db.execute("SELECT * FROM guests");
        res.json(rows);
    } catch (err) {
        console.error("GET /api/guests error:", err.message);
        res.status(500).json({ error: "Failed to fetch guests" });
    }
});

// POST tambah tamu
app.post("/api/guests", async (req, res) => {
    const { nama, nik, gender } = req.body;
    try {
        if (!db) return res.status(503).json({ error: "Database not ready" });
        const [result] = await db.execute(
            "INSERT INTO guests (nama, nik, gender) VALUES (?, ?, ?)",
            [nama, nik, gender]
        );
        res.json({ id: result.insertId }); 
    } catch (err) {
        console.error("POST /api/guests error:", err.message);
        res.status(500).json({ error: "Failed to add guest" });
    }
});

// PUT update tamu
app.put("/api/guests/:id", async (req, res) => {
    const { id } = req.params;
    const { nama, nik, gender } = req.body;
    try {
        if (!db) return res.status(503).json({ error: "Database not ready" });
        const [result] = await db.execute(
            "UPDATE guests SET nama=?, nik=?, gender=? WHERE id=?",
            [nama, nik, gender, id]
        );
        res.json({ updated: result.changedRows }); 
    } catch (err) {
        console.error("PUT /api/guests/:id error:", err.message);
        res.status(500).json({ error: "Failed to update guest" });
    }
});

// DELETE tamu
app.delete("/api/guests/:id", async (req, res) => {
    const { id } = req.params;
    try {
        if (!db) return res.status(503).json({ error: "Database not ready" });
        const [result] = await db.execute("DELETE FROM guests WHERE id=?", [id]);
        res.json({ deleted: result.affectedRows }); 
    } catch (err) {
        console.error("DELETE /api/guests/:id error:", err.message);
        res.status(500).json({ error: "Failed to delete guest" });
    }
});

// Route tampilan HTML (Diasumsikan ada file app.html di folder root)
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "app.html"));
});


// ===================================================================
// SERVER START
// ===================================================================
app.listen(portApp, "0.0.0.0", () => {
    console.log(`Server running on port ${portApp}`);
});
