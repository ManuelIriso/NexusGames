/* Pool compartido de mysql2 con interfaz de promesas. Las rutas pueden ejecutar consultas parametrizadas directamente o tomar una conexión exclusiva para una transacción. */

import "dotenv/config";
import mysql from "mysql2/promise";

// Creamos un grupo de conexiones con MySQL.
// El pool reutiliza hasta diez conexiones y encola las solicitudes cuando están ocupadas.
// Cada ruta que toma una conexión para una transacción debe liberarla al terminar.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

export default pool;
