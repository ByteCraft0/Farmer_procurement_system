const path = require("path");
const mysql = require("mysql2/promise");

require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const db = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  user: process.env.DB_USER || "1234",
  password: process.env.DB_PASSWORD || "1234",
  database: process.env.DB_NAME || "fpms_db",
  port: Number(process.env.DB_PORT) || 3306,
});

module.exports = db;
