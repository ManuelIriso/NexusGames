import "dotenv/config";
import express from "express";

import productosRoutes from "./routes/productosRoutes.js";
import pedidosRoutes from "./routes/pedidosRoutes.js";

import cookieParser from "cookie-parser";

const app = express();

const PORT = process.env.PORT || 3000;

// Permite recibir datos JSON en peticiones POST.
app.use(express.json({ limit: "100kb" }));

// Permite leer las cookies enviadas por el navegador.
app.use(cookieParser());

// Ruta de comprobación del servidor.
app.get("/api/saludo", (req, res) => {
  res.json({
    mensaje: "Bienvenido a la API de Nexus Games",
  });
});

// Rutas del catálogo.
app.use("/api/productos", productosRoutes);

// Rutas de pedidos.
app.use("/api/pedidos", pedidosRoutes);

// Inicio del servidor.
app.listen(PORT, () => {
  console.log(`Servidor Nexus Games funcionando en el puerto ${PORT}`);
});
