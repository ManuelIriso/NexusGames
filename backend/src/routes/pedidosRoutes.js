/* API de pedidos y lógica de registro compartida con Stripe. Comprueba los datos del checkout, registra compras y devuelve a ProfileOrders el historial del titular. */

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

function calcularHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

// ======================================================
// IDENTIFICACIÓN DEL USUARIO REGISTRADO
// ======================================================

async function obtenerUsuarioAutenticado(req) {
  const token = req.cookies?.[COOKIE_AUTENTICACION];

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

  return sesiones[0]?.usuario_id ?? null;
}

// ======================================================
// CONFIGURACIÓN DE PEDIDOS
// ======================================================

const gastosEnvio = {
  estandar: 4.95,
  express: 8.95,
};

const euros = (centimos) =>
  Number((centimos / 100).toFixed(2));

function errorPedido(mensaje, estado = 400) {
  const error = new Error(mensaje);
  error.estado = estado;
  return error;
}

// ======================================================
// VALIDACIÓN DEL PEDIDO
// ======================================================

// Normaliza los datos de contacto y entrega y agrupa los identificadores y cantidades recibidos. Los precios se determinan en el servidor.
function validarPedido(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw errorPedido("Debes enviar los datos del pedido.");
  }

  const { cliente, productos, tipoEnvio, metodoPago } = body;

  if (
    !cliente ||
    typeof cliente !== "object" ||
    Array.isArray(cliente)
  ) {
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
    throw errorPedido(
      "El código postal debe tener cinco dígitos.",
    );
  }

  if (
    cliente.telefono != null &&
    typeof cliente.telefono !== "string"
  ) {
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
    throw errorPedido(
      "El pedido debe contener entre 1 y 20 líneas.",
    );
  }

  // Agrupamos productos repetidos.
  const cantidades = new Map();

  for (const item of productos) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item)
    ) {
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
      throw errorPedido(
        "El producto o su cantidad no son válidos.",
      );
    }

    const acumulada = (cantidades.get(id) || 0) + cantidad;

    if (acumulada > 99) {
      throw errorPedido(
        "Cantidad máxima de 99 unidades por producto.",
      );
    }

    cantidades.set(id, acumulada);
  }

  const lineas = [...cantidades.entries()].sort(
    (a, b) => a[0] - b[0],
  );

  return {
    datos,
    lineas,
    tipoEnvio,
    metodoPago,
  };
}

// ======================================================
// GET /api/pedidos/mios
// HISTORIAL DE PEDIDOS
// ======================================================

// Recupera los pedidos del titular y sus líneas. La respuesta agrupa las filas para entregar a React un objeto por pedido.
router.get("/mios", async (req, res) => {
  try {
    const usuarioId = await obtenerUsuarioAutenticado(req);
    const tokenInvitado = obtenerTokenSesion(req);

    if (usuarioId === null && !tokenInvitado) {
      return res.json([]);
    }

    const condicion =
      usuarioId !== null
        ? "p.usuario_id = ?"
        : "p.sesion_invitado_hash = ?";

    const valorBusqueda =
      usuarioId !== null
        ? usuarioId
        : calcularHash(tokenInvitado);

    const [filas] = await pool.execute(
      `SELECT
         p.id,
         DATE_FORMAT(p.fecha, '%d/%m/%Y') AS fecha,
         p.estado,
p.estado_pago AS estadoPago,
p.metodo_pago AS metodoPago,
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
            nombresEstado[String(fila.estado).toLowerCase()] ||
            fila.estado,
          estadoPago: fila.estadoPago,
metodoPago: fila.metodoPago,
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
// FUNCIÓN COMPARTIDA PARA REGISTRAR PEDIDOS
// ======================================================

/**
 * Registra el pedido y descuenta existencias dentro de la transacción del llamador.
 * La conexión recibida debe tener una transacción abierta; quien la obtiene
 * también confirma, revierte y libera la conexión.
 * cotizacion contiene los precios fijados por el servidor al iniciar Stripe;
 * sin ella, se utilizan los precios consultados al registrar la transferencia.
 * Devuelve la referencia, los importes y las líneas confirmadas del pedido.
 */
export async function registrarPedido(
  conexion,
  pedido,
  usuarioId,
  hashSesion,
  cotizacion = null,
) {
  const {
    datos,
    lineas,
    tipoEnvio,
    metodoPago,
  } = pedido;

  // El pago y la preparación del pedido tienen estados independientes.
  const estadoPago =
    metodoPago === "tarjeta" && cotizacion
      ? "pagado"
      : "pendiente";

  let subtotalCentimos = 0;

  const productosPedido = [];

  for (const [id, cantidad] of lineas) {
    const cotizado = cotizacion?.find(
      (item) => item.id === id,
    );

    if (
      cotizacion &&
      (!cotizado || cotizado.cantidad !== cantidad)
    ) {
      throw errorPedido(
        "La cotización del pago no coincide con el pedido.",
        409,
      );
    }

    // FOR UPDATE mantiene bloqueado el producto entre la comprobación
    // de existencias y el descuento efectuado por esta transacción.
    const [filas] = await conexion.execute(
      `SELECT id, nombre, precio, stock, activo
       FROM productos
       WHERE id = ?
       FOR UPDATE`,
      [id],
    );

    if (filas.length === 0 || !filas[0].activo) {
      throw errorPedido(
        `El producto ${id} no está disponible.`,
        404,
      );
    }

    const producto = filas[0];

    if (producto.stock < cantidad) {
      throw errorPedido(
        `Stock insuficiente para ${producto.nombre}.`,
        409,
      );
    }

    // Stripe utiliza el precio cotizado previamente
    // por el servidor. La transferencia consulta MySQL.
    const precioCentimos = Math.round(
      Number(cotizado?.precioUnitario ?? producto.precio) * 100,
    );

    subtotalCentimos += precioCentimos * cantidad;

    productosPedido.push({
      id: producto.id,
      nombre: cotizado?.nombre ?? producto.nombre,
      cantidad,
      precioUnitario: euros(precioCentimos),
    });

    // Descontamos las existencias.
    await conexion.execute(
      `UPDATE productos
       SET stock = stock - ?
       WHERE id = ?`,
      [cantidad, id],
    );
  }

  const envioCentimos = Math.round(
    gastosEnvio[tipoEnvio] * 100,
  );

  const totalCentimos = subtotalCentimos + envioCentimos;

  // La cabecera conserva comprador, entrega, pago e importes.
  // Su identificador enlaza las filas de lineas_pedido.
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
     estado_pago,
     subtotal,
     total,
     usuario_id,
     sesion_invitado_hash
   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    estadoPago,
    euros(subtotalCentimos),
    euros(totalCentimos),
    usuarioId,
    hashSesion,
  ],
);
  const pedidoId = resultado.insertId;

  // Cada línea conserva cantidad y precio de la compra, aunque el
  // catálogo se actualice después.
  for (const producto of productosPedido) {
    await conexion.execute(
      `INSERT INTO lineas_pedido (
         pedido_id,
         producto_id,
         cantidad,
         precio_unitario
       ) VALUES (?, ?, ?, ?)`,
      [
        pedidoId,
        producto.id,
        producto.cantidad,
        producto.precioUnitario,
      ],
    );
  }

  return {
    id: pedidoId,
    estado: "pendiente",
    estadoPago,
    subtotal: euros(subtotalCentimos),
    gastosEnvio: euros(envioCentimos),
    total: euros(totalCentimos),
    productos: productosPedido,
  };
}

// ======================================================
// POST /api/pedidos
// TRANSFERENCIA BANCARIA SIMULADA
// ======================================================

// Registra por transferencia. El pedido queda pendiente de pago y el descuento de inventario se confirma con la cabecera y las líneas.
router.post("/", async (req, res) => {
  let conexion;

  try {
    const pedidoValidado = validarPedido(req.body);

    // Impedimos registrar compras con tarjeta
    // sin pasar previamente por Stripe.
    if (pedidoValidado.metodoPago === "tarjeta") {
      throw errorPedido(
        "Los pedidos con tarjeta deben pagarse mediante Stripe.",
      );
    }

    const usuarioId = await obtenerUsuarioAutenticado(req);

    const tokenSesion =
      usuarioId === null
        ? obtenerTokenSesion(req) ||
          randomBytes(32).toString("hex")
        : null;

    const hashSesion = tokenSesion
      ? calcularHash(tokenSesion)
      : null;

    conexion = await pool.getConnection();

    await conexion.beginTransaction();

    const pedido = await registrarPedido(
      conexion,
      pedidoValidado,
      usuarioId,
      hashSesion,
    );

    await conexion.commit();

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
      pedido,
    });
  } catch (error) {
    if (conexion) {
      try {
        await conexion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir pedido:",
          errorRollback,
        );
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
    if (conexion) {
      conexion.release();
    }
  }
});

// Exportamos las funciones que necesita Stripe.
export {
  validarPedido,
  obtenerUsuarioAutenticado,
  obtenerTokenSesion,
  calcularHash,
  gastosEnvio,
  errorPedido,
  NOMBRE_COOKIE,
};

export default router;
