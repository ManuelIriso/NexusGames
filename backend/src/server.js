/* Punto de entrada de la API. Express monta los routers por prefijo y en orden de registro. React consume las rutas /api; los routers que necesitan datos comparten el pool de config/db.js. */

import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";

// Rutas de nuestra aplicación.
import productosRoutes from "./routes/productosRoutes.js";
import pedidosRoutes from "./routes/pedidosRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import direccionesRoutes from "./routes/direccionesRoutes.js";
import recuperacionRoutes from "./routes/recuperacionRoutes.js";
import adminProductosRoutes from "./routes/adminProductosRoutes.js";
import adminPedidosRoutes from "./routes/adminPedidosRoutes.js";
import adminCategoriasRoutes from "./routes/adminCategoriesRoutes.js";
import adminUsuariosRoutes from "./routes/adminUsuariosRoutes.js";
import adminImagenesRoutes from "./routes/adminImagenesRoutes.js";
import passwordRecoveryRoutes from "./routes/passwordRecoveryRoutes.js";
import stripeRoutes, { webhookStripe } from "./routes/stripeRoutes.js";

import chatRoutes from "./routes/chatRoutes.js";

// Creamos la aplicación Express.
const app = express();

// Stripe verifica la firma sobre el cuerpo original. Esta ruta debe recibirlo
// antes de que express.json lo convierta en un objeto.
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  webhookStripe,
);

// Permitimos recibir datos JSON desde React.
app.use(express.json({ limit: "100kb" }));

// Puerto del servidor.
const PORT = process.env.PORT || 3000;

// Permitimos recibir datos JSON desde React.
app.use(express.json({ limit: "100kb" }));

// Permitimos leer las cookies de las sesiones.
// Los routers de sesión leen req.cookies después de este middleware.
app.use(cookieParser());

// Ruta para comprobar que el servidor funciona.
app.get("/api/saludo", (req, res) => {
  res.json({
    mensaje: "Bienvenido a la API de Nexus Games",
  });
});

// API de productos.
app.use("/api/productos", productosRoutes);

// API de pedidos.
app.use("/api/pedidos", pedidosRoutes);

// API de autenticación de usuarios.
app.use("/api/auth", authRoutes);

// Este router atiende las rutas de recuperación antes de recuperacionRoutes.
app.use("/api/auth", passwordRecoveryRoutes);

// API de direcciones del usuario autenticado.
app.use("/api/direcciones", direccionesRoutes);

app.use("/api/auth", recuperacionRoutes);

app.use("/api/admin/pedidos", adminPedidosRoutes);

app.use("/api/admin/usuarios", adminUsuariosRoutes);

app.use("/api/admin/imagenes", adminImagenesRoutes);

// El orden es significativo: este router también declara GET /categorias
// y responde antes del listado del router de categorías registrado después.
app.use("/api/admin", adminProductosRoutes);

app.use("/api/admin/categorias", adminCategoriasRoutes);

// API de pagos con Stripe.
app.use("/api/stripe", stripeRoutes);

app.use("/api/chat", chatRoutes);

// Ponemos en funcionamiento el servidor.
app.listen(PORT, () => {
  console.log(`Servidor Nexus Games funcionando en el puerto ${PORT}`);
});
