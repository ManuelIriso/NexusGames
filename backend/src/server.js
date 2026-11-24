/* Importamos Express */
import express from "express";

import productosRoutes from "./routes/productosRoutes.js";

/* Creamos nuestra aplicación Express */
const app = express();

/* Definimos el puerto de nuestro servidor */
const PORT = 3000;

/* Creamos nuestra primera ruta GET */
app.get("/api/saludo", (req, res) => {
  res.json({
    mensaje: "Bienvenido a la API de Nexus Games",
  });
});
app.use("/api/productos", productosRoutes);
/* Iniciamos el servidor */
app.listen(PORT, () => {
  console.log(`Servidor Nexus Games funcionando en el puerto ${PORT}`);
});
