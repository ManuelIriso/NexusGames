import { Router } from "express";
import pool from "../config/db.js";
import { createHash, randomBytes } from "node:crypto";

const router = Router();

// Cookies utilizadas por Nexus Games.
const NOMBRE_COOKIE = "nexus_sesion_invitado";
const COOKIE_AUTENTICACION = "nexus_auth";

// ======================================================
// IDENTIFICACIÓN DEL CLIENTE INVITADO
// ======================================================

function obtenerTokenSesion(req) {
  const token = req.cookies?.[NOMBRE_COOKIE];

  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token)
    ? token
    : null;
}

// Almacenamos únicamente hashes de los tokens.
function calcularHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

// ======================================================
// IDENTIFICACIÓN DEL USUARIO REGISTRADO
// ======================================================

async function obtenerUsuarioAutenticado(req) {
  const token = req.cookies?.[COOKIE_AUTENTICACION];

  // Si no hay sesión de usuario, puede comprar como invitado.
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  const [sesiones] = await pool.execute(
    `SELECT usuario_id
     FROM sesiones_usuario
     WHERE token_hash = ?
       AND expira_en > UTC_TIMESTAMP()
     LIMIT 1`,
    [calcularHash(token)],
  );

  // Nunca confiamos en un ID enviado desde React.
  return sesiones[0]?.usuario_id ?? null;
}

// ======================================================
// CONFIGURACIÓN DE PEDIDOS
// ======================================================

// Gastos de envío definidos en el servidor.
const gastosEnvio = {
  estandar: 4.95,
  express: 8.95,
};

// Convertimos céntimos a euros.
const euros = (centimos) => Number((centimos / 100).toFixed(2));

// Creamos errores controlados.
function errorPedido(mensaje, estado = 400) {
  const error = new Error(mensaje);
  error.estado = estado;
  return error;
}

// ======================================================
// VALIDACIÓN DEL PEDIDO
// ======================================================

function validarPedido(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw errorPedido("Debes enviar los datos del pedido.");
  }

  const { cliente, productos, tipoEnvio, metodoPago } = body;

  if (!cliente || typeof cliente !== "object" || Array.isArray(cliente)) {
    throw errorPedido("Faltan los datos del cliente.");
  }

  const limites = {
    nombre: 100,
    apellidos: 150,
    email: 150,
    direccion: 255,
    codigoPostal: 5,
    ciudad: 100,
    provincia: 100,
  };

  const datos = {};

  for (const [campo, maximo] of Object.entries(limites)) {
    const valor = cliente[campo];

    if (typeof valor !== "string" || !valor.trim()) {
      throw errorPedido(`El campo ${campo} es obligatorio.`);
    }

    datos[campo] = valor.trim();

    if (datos[campo].length > maximo) {
      throw errorPedido(`El campo ${campo} es demasiado largo.`);
    }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) {
    throw errorPedido("El correo electrónico no es válido.");
  }

  if (!/^\d{5}$/.test(datos.codigoPostal)) {
    throw errorPedido("El código postal debe tener cinco dígitos.");
  }

  if (cliente.telefono != null && typeof cliente.telefono !== "string") {
    throw errorPedido("El teléfono no es válido.");
  }

  datos.telefono = (cliente.telefono || "").trim();

  if (datos.telefono.length > 20) {
    throw errorPedido("El teléfono es demasiado largo.");
  }

  if (!Object.hasOwn(gastosEnvio, tipoEnvio)) {
    throw errorPedido("El tipo de envío no es válido.");
  }

  if (!["tarjeta", "transferencia"].includes(metodoPago)) {
    throw errorPedido("El método de pago no es válido.");
  }

  if (
    !Array.isArray(productos) ||
    productos.length === 0 ||
    productos.length > 20
  ) {
    throw errorPedido("El pedido debe contener entre 1 y 20 líneas.");
  }

  // Agrupamos productos repetidos y validamos cantidades.
  const cantidades = new Map();

  for (const item of productos) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw errorPedido("Hay un producto no válido.");
    }

    const id = Number(item.id);
    const cantidad = Number(item.cantidad);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !Number.isSafeInteger(cantidad) ||
      cantidad < 1 ||
      cantidad > 99
    ) {
      throw errorPedido("El producto o su cantidad no son válidos.");
    }

    const acumulada = (cantidades.get(id) || 0) + cantidad;

    if (acumulada > 99) {
      throw errorPedido("Cantidad máxima de 99 unidades por producto.");
    }

    cantidades.set(id, acumulada);
  }

  // Mantenemos un orden constante al bloquear productos.
  const lineas = [...cantidades.entries()].sort((a, b) => a[0] - b[0]);

  return {
    datos,
    lineas,
    tipoEnvio,
    metodoPago,
  };
}

// ======================================================
// GET /api/pedidos/mios
// Historial del usuario registrado o del invitado.
// ======================================================

router.get("/mios", async (req, res) => {
  try {
    const usuarioId = await obtenerUsuarioAutenticado(req);
    const tokenInvitado = obtenerTokenSesion(req);

    // Si hay usuario autenticado, consultamos sus pedidos.
    // Si no, conservamos el historial del navegador invitado.
    if (usuarioId === null && !tokenInvitado) {
      return res.json([]);
    }

    const condicion =
      usuarioId !== null ? "p.usuario_id = ?" : "p.sesion_invitado_hash = ?";

    const valorBusqueda =
      usuarioId !== null ? usuarioId : calcularHash(tokenInvitado);

    const [filas] = await pool.execute(
      `SELECT
         p.id,
         DATE_FORMAT(p.fecha, '%d/%m/%Y') AS fecha,
         p.estado,
         p.gastos_envio AS envio,
         lp.cantidad,
         lp.precio_unitario AS precio,
         pr.nombre
       FROM pedidos p
       INNER JOIN lineas_pedido lp
         ON lp.pedido_id = p.id
       INNER JOIN productos pr
         ON pr.id = lp.producto_id
       WHERE ${condicion}
       ORDER BY p.fecha DESC, p.id DESC, lp.id`,
      [valorBusqueda],
    );

    // Agrupamos las líneas correspondientes a cada pedido.
    const pedidos = new Map();

    const nombresEstado = {
      pendiente: "Pendiente",
      "en preparación": "En preparación",
      enviado: "Enviado",
      entregado: "Entregado",
      cancelado: "Cancelado",
    };

    for (const fila of filas) {
      if (!pedidos.has(fila.id)) {
        pedidos.set(fila.id, {
          id: `NG-${String(fila.id).padStart(5, "0")}`,
          fecha: fila.fecha,
          estado:
            nombresEstado[String(fila.estado).toLowerCase()] || fila.estado,
          envio: Number(fila.envio),
          productos: [],
        });
      }

      pedidos.get(fila.id).productos.push({
        nombre: fila.nombre,
        precio: Number(fila.precio),
        cantidad: Number(fila.cantidad),
      });
    }

    return res.json([...pedidos.values()]);
  } catch (error) {
    console.error("Error al consultar pedidos:", error);

    return res.status(500).json({
      error: "No se pudieron recuperar los pedidos.",
    });
  }
});

// ======================================================
// POST /api/pedidos
// Registramos una compra simulada.
// ======================================================

router.post("/", async (req, res) => {
  let conexion;

  try {
    const { datos, lineas, tipoEnvio, metodoPago } = validarPedido(req.body);

    // NUEVO:
    // Comprobamos si la compra pertenece a un usuario.
    const usuarioId = await obtenerUsuarioAutenticado(req);

    // Las compras invitadas siguen utilizando su cookie.
    // Las compras de usuarios registrados utilizan usuario_id.
    const tokenSesion =
      usuarioId === null
        ? obtenerTokenSesion(req) || randomBytes(32).toString("hex")
        : null;

    const hashSesion = tokenSesion ? calcularHash(tokenSesion) : null;

    conexion = await pool.getConnection();

    // Todas las operaciones pertenecen a una transacción.
    await conexion.beginTransaction();

    let subtotalCentimos = 0;
    const productosPedido = [];

    for (const [id, cantidad] of lineas) {
      // Bloqueamos cada producto mientras se procesa.
      const [filas] = await conexion.execute(
        `SELECT id, nombre, precio, stock, activo
         FROM productos
         WHERE id = ?
         FOR UPDATE`,
        [id],
      );

      if (filas.length === 0 || !filas[0].activo) {
        throw errorPedido(`El producto ${id} no está disponible.`, 404);
      }

      const producto = filas[0];

      if (producto.stock < cantidad) {
        throw errorPedido(`Stock insuficiente para ${producto.nombre}.`, 409);
      }

      // Siempre utilizamos el precio almacenado en MySQL.
      const precioCentimos = Math.round(Number(producto.precio) * 100);

      subtotalCentimos += precioCentimos * cantidad;

      productosPedido.push({
        id: producto.id,
        nombre: producto.nombre,
        cantidad,
        precioUnitario: euros(precioCentimos),
      });

      // Actualizamos el stock.
      await conexion.execute(
        `UPDATE productos
         SET stock = stock - ?
         WHERE id = ?`,
        [cantidad, id],
      );
    }

    const envioCentimos = Math.round(gastosEnvio[tipoEnvio] * 100);

    const totalCentimos = subtotalCentimos + envioCentimos;

    // NUEVO:
    // Guardamos usuario_id para usuarios registrados.
    // Conservamos sesion_invitado_hash para invitados.
    const [resultado] = await conexion.execute(
      `INSERT INTO pedidos (
         nombre,
         apellidos,
         email,
         telefono,
         direccion,
         codigo_postal,
         ciudad,
         provincia,
         tipo_envio,
         gastos_envio,
         metodo_pago,
         subtotal,
         total,
         usuario_id,
         sesion_invitado_hash
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        datos.nombre,
        datos.apellidos,
        datos.email,
        datos.telefono || null,
        datos.direccion,
        datos.codigoPostal,
        datos.ciudad,
        datos.provincia,
        tipoEnvio,
        euros(envioCentimos),
        metodoPago,
        euros(subtotalCentimos),
        euros(totalCentimos),
        usuarioId,
        hashSesion,
      ],
    );

    const pedidoId = resultado.insertId;

    // Guardamos los productos del pedido.
    for (const producto of productosPedido) {
      await conexion.execute(
        `INSERT INTO lineas_pedido (
           pedido_id,
           producto_id,
           cantidad,
           precio_unitario
         ) VALUES (?, ?, ?, ?)`,
        [pedidoId, producto.id, producto.cantidad, producto.precioUnitario],
      );
    }

    // Confirmamos la transacción completa.
    await conexion.commit();

    // Solo los invitados necesitan la cookie de compras.
    // No alteramos su funcionamiento anterior.
    if (tokenSesion) {
      res.cookie(NOMBRE_COOKIE, tokenSesion, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/api",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return res.status(201).json({
      mensaje: "Pedido de demostración registrado correctamente.",
      aviso: "No se ha realizado ningún cobro real.",
      pedido: {
        id: pedidoId,
        estado: "pendiente",
        subtotal: euros(subtotalCentimos),
        gastosEnvio: euros(envioCentimos),
        total: euros(totalCentimos),
        productos: productosPedido,
      },
    });
  } catch (error) {
    // Si algo falla, deshacemos la transacción.
    if (conexion) {
      try {
        await conexion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir pedido:", errorRollback);
      }
    }

    if (!error.estado) {
      console.error("Error al registrar pedido:", error);
    }

    return res.status(error.estado || 500).json({
      error: error.estado
        ? error.message
        : "No se ha podido registrar el pedido.",
    });
  } finally {
    if (conexion) conexion.release();
  }
});

export default router;
