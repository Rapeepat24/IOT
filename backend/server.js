const express = require("express");
const mqtt = require("mqtt");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const app = express();
const port = 7000;
const JWT_SECRET = "123456";

app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Missing token" });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: "Invalid token" });
    req.user = user;
    next();
  });
}

const db = mysql.createPool({
  host: "127.0.0.1",
  user: "root",
  password: "123456",
  database: "iot68_e1",
});


const MQTT_SERVER = "mqtt://broker.hivemq.com";
const topicTemp = "rapeepat/sensor/temp";
const topicHumidity = "rapeepat/sensor/humidity";
const mqtt_id = "rapeepat_" + Math.random().toString(16).substr(2, 8);

console.log(`Connecting to MQTT Broker: ${MQTT_SERVER}`);
const client = mqtt.connect(MQTT_SERVER, { clientId: mqtt_id });

client.on("connect", () => {
  console.log("MQTT Connected");
  client.subscribe([topicTemp, topicHumidity], (err) => {
    if (err) console.error("MQTT Subscribe Error:", err);
    else console.log(`Subscribed to ${topicTemp} & ${topicHumidity}`);
  });
});

client.on("message", async (topic, message) => {
  const msg = message.toString();
  try {
    if (topic === topicTemp) {
      await db.query("INSERT INTO sensor_data (type, value) VALUES (?, ?)", ["temp", msg]);
      client.publish("rerapeepat/sensor/temp", JSON.stringify({ value: msg }));
    } else if (topic === topicHumidity) {
      await db.query("INSERT INTO sensor_data (type, value) VALUES (?, ?)", ["humidity", msg]);
      client.publish("rerapeepat/sensor/humidity", JSON.stringify({ value: msg }));
    }
  } catch (err) {
    console.error("MQTT save error:", err);
  }
});

client.on("error", (err) => console.error("MQTT Error:", err));
client.on("disconnect", () => console.log("MQTT Disconnected"));


// Login
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query("SELECT * FROM users WHERE email=? AND password=?", [email, password]);
    if (rows.length === 0) return res.status(401).json({ status: "error", message: "Invalid credentials" });

    const user = rows[0];
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: "1h" });
    res.json({ status: "ok", user, token });
  } catch (err) {
    console.error("Login Error:", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});


app.post("/insert", async (req, res) => {
  try {
    const { email, password, status, dep } = req.body;
    await db.query("INSERT INTO users (email, password, status, dep) VALUES (?, ?, ?, ?)", [email, password, status, dep]);
    const [rows] = await db.query("SELECT * FROM users");
    res.json(rows);
  } catch (err) {
    console.error("Insert Error:", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});


app.put("/edit-user/:id", async (req, res) => {
  try {
    const { email, password, status, dep } = req.body;
    const [result] = await db.query("UPDATE users SET email=?, password=?, status=?, dep=? WHERE id=?", [email, password, status, dep, req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: "User not found" });

    const [rows] = await db.query("SELECT * FROM users");
    res.json(rows);
  } catch (err) {
    console.error("Update Error:", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});


app.delete("/delete-user/:id", async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM users WHERE id=?", [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: "User not found" });

    const [rows] = await db.query("SELECT * FROM users");
    res.json(rows);
  } catch (err) {
    console.error("Delete Error:", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});


app.get("/users", authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM users");
    res.json(rows);
  } catch (err) {
    console.error("Get Users Error:", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});


app.get("/sensors", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM sensor_data ORDER BY created_at DESC LIMIT 50");
    res.json(rows);
  } catch (err) {
    console.error("Get Sensors Error:", err);
    res.status(500).json({ status: "error", message: err.message });
  }
});


app.listen(port, () => {
  console.log(`🚀 Server running at http://localhost:${port}`);
});
