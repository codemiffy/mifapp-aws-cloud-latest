require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const path = require("path");
const AWS = require("aws-sdk");
const axios = require("axios");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// ======================
// AWS SECRETS MANAGER
// ======================
const secretId = process.env.SECRET_ID;
const region = process.env.AWS_REGION || "us-east-1";
const secretsManager = new AWS.SecretsManager({ region });

let db;
let dbConfig = {};

// ======================
// DB CREDENTIALS
// ======================
async function getDbCredentials() {
    try {
        const data = await secretsManager
            .getSecretValue({ SecretId: secretId })
            .promise();

        const secret = JSON.parse(data.SecretString);

        dbConfig = {
            host: secret.host,
            user: secret.username,
            password: secret.password,
            database: secret.dbname,
            port: secret.port || 3306
        };
    } catch (err) {
        console.error("FAILED TO LOAD DB SECRET:", err.message);
        process.exit(1);
    }
}

// ======================
// DB CONNECTION (POOL)
// ======================
async function connectDB() {
    try {
        await getDbCredentials();

        db = mysql.createPool({
            ...dbConfig,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });

        await db.query("SELECT 1");

        await db.query(`
            CREATE TABLE IF NOT EXISTS guests (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nama VARCHAR(255),
                nik VARCHAR(255),
                gender VARCHAR(50)
            )
        `);

        console.log("Database connected (POOL)");
    } catch (err) {
        console.error("DB CONNECTION FAILED:", err.message);
        process.exit(1);
    }
}

connectDB();

// ======================
// HEALTH CHECK (ALB)
// ======================
app.get("/health", async (req, res) => {
    try {
        await db.query("SELECT 1");
        res.status(200).send("OK");
    } catch {
        res.status(500).send("DB ERROR");
    }
});

// ======================
// INSTANCE INFO (IMDSv2)
// ======================
app.get("/instance-info", async (req, res) => {
    try {
        // 1. Ambil token IMDSv2
        const tokenRes = await axios.put(
            "http://169.254.169.254/latest/api/token",
            null,
            {
                headers: {
                    "X-aws-ec2-metadata-token-ttl-seconds": "21600"
                },
                timeout: 100
            }
        );

        const token = tokenRes.data;

        // 2. Ambil instance-id
        const instanceRes = await axios.get(
            "http://169.254.169.254/latest/meta-data/instance-id",
            {
                headers: {
                    "X-aws-ec2-metadata-token": token
                },
                timeout: 100
            }
        );

        res.json({ instanceId: instanceRes.data });
    } catch (err) {
        res.json({ instanceId: "unknown" });
    }
});

// ======================
// CRUD API
// ======================
app.get("/api/guests", async (req, res) => {
    const [rows] = await db.execute("SELECT * FROM guests");
    res.json(rows);
});

app.post("/api/guests", async (req, res) => {
    const { nama, nik, gender } = req.body;
    const [result] = await db.execute(
        "INSERT INTO guests (nama, nik, gender) VALUES (?, ?, ?)",
        [nama, nik, gender]
    );
    res.json({ id: result.insertId });
});

app.put("/api/guests/:id", async (req, res) => {
    const { id } = req.params;
    const { nama, nik, gender } = req.body;
    await db.execute(
        "UPDATE guests SET nama=?, nik=?, gender=? WHERE id=?",
        [nama, nik, gender, id]
    );
    res.json({ success: true });
});

app.delete("/api/guests/:id", async (req, res) => {
    const { id } = req.params;
    await db.execute("DELETE FROM guests WHERE id=?", [id]);
    res.json({ success: true });
});

// ======================
// ROOT
// ======================
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "app.html"));
});

// ======================
app.listen(3000, "0.0.0.0", () => {
    console.log("Server running on port 3000");
});
