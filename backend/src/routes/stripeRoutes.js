/* Pago con tarjeta en modo de pruebas. CheckoutPage inicia la redirección y confirma el retorno. El webhook de server.js puede finalizar la misma compra aunque el navegador se cierre. */

import { Router } from "express";
import Stripe from "stripe";
import { randomBytes } from "node:crypto";
import pool from "../config/db.js";

import {
  validarPedido,
  obtenerUsuarioAutenticado,
  obtenerTokenSesion,
  calcularHash,
  gastosEnvio,
  errorPedido,
  NOMBRE_COOKIE,
  registrarPedido,
} from "./pedidosRoutes.js";

const router = Router();

const json = (valor) =>
  typeof valor === "string" ? JSON.parse(valor) : valor;

// Solo permitimos claves de prueba.
function clienteStripe() {
  const clave = process.env.STRIPE_SECRET_KEY || "";

  if (!clave.startsWith("sk_test_")) {
    throw errorPedido(
      "Configura una clave secreta de pruebas de Stripe.",
      503,
    );
  }

  return new Stripe(clave);
}

function responderError(res, error) {
  if (!error.estado) {
    console.error("Error de Stripe:", error.message);
  }

  return res.status(error.estado || 500).json({
    error: error.estado
      ? error.message
      : "No se ha podido procesar el pago. Comprueba el servidor.",
  });
}

// ======================================================
// CREAR SESIÓN DE PAGO
// ======================================================

// Recibe la cesta, los datos del pedido y el envío. Cotiza con precios de MySQL en céntimos y en EUR.
// Comprueba las existencias en ese momento; el descuento se intenta después de cobrar.
router.post("/crear-sesion", async (req, res) => {
  try {
    const pedido = validarPedido(req.body);

    if (pedido.metodoPago !== "tarjeta") {
      throw errorPedido("Método de pago no válido.");
    }

    const usuarioId = await obtenerUsuarioAutenticado(req);

    const token =
      usuarioId === null
        ? obtenerTokenSesion(req) || randomBytes(32).toString("hex")
        : null;

    // La sesión de pago queda asociada al identificador de cuenta o al hash del token de invitado.
    const hashSesion = token ? calcularHash(token) : null;

    const cotizacion = [];
    const lineItems = [];

    let totalCentimos = 0;

    // Consultamos los precios y las existencias en MySQL.
    for (const [id, cantidad] of pedido.lineas) {
      const [filas] = await pool.execute(
        `SELECT id, nombre, precio, stock, activo
         FROM productos
         WHERE id = ?`,
        [id],
      );

      const producto = filas[0];

      if (!producto?.activo || producto.stock < cantidad) {
        throw errorPedido(
          `Producto ${id} no disponible o sin stock suficiente.`,
          409,
        );
      }

      const precio = Math.round(Number(producto.precio) * 100);

      if (!Number.isSafeInteger(precio) || precio < 0) {
        throw errorPedido("Precio de producto no válido.", 409);
      }

      cotizacion.push({
        id,
        nombre: producto.nombre,
        precioUnitario: precio / 100,
        cantidad,
      });

      totalCentimos += precio * cantidad;

      lineItems.push({
        price_data: {
          currency: "eur",
          unit_amount: precio,
          product_data: {
            name: producto.nombre,
          },
        },
        quantity: cantidad,
      });
    }

    // Añadimos los gastos de envío.
    const envio = Math.round(gastosEnvio[pedido.tipoEnvio] * 100);

    totalCentimos += envio;

    lineItems.push({
      price_data: {
        currency: "eur",
        unit_amount: envio,
        product_data: {
          name: "Gastos de envío",
        },
      },
      quantity: 1,
    });

    const stripe = clienteStripe();

    const frontend = (
      process.env.FRONTEND_URL || "http://localhost:5173"
    ).replace(/\/+$/, "");

    // Creamos la sesión de pago en Stripe.
    // Stripe devuelve una URL para el navegador. El retorno incluye el identificador de sesión y la cancelación vuelve al checkout.
    const sesion = await stripe.checkout.sessions.create({
      mode: "payment",
      allowed_payment_method_types: ["card"],
      line_items: lineItems,

      success_url:
        `${frontend}/checkout?session_id={CHECKOUT_SESSION_ID}`,

      cancel_url:
        `${frontend}/checkout?pago=cancelado`,
    });

    // Guardamos la sesión antes de redirigir al cliente.
    try {
      await pool.execute(
        `INSERT INTO sesiones_pago_stripe (
           session_id,
           usuario_id,
           sesion_invitado_hash,
           datos,
           total_centimos
         ) VALUES (?, ?, ?, ?, ?)`,
        [
          sesion.id,
          usuarioId,
          hashSesion,
          JSON.stringify({ pedido, cotizacion }),
          totalCentimos,
        ],
      );
    } catch (error) {
      await stripe.checkout.sessions
        .expire(sesion.id)
        .catch(() => {});

      throw error;
    }

    // Identificamos a los clientes invitados.
    if (token) {
      res.cookie(NOMBRE_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/api",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return res.json({
      url: sesion.url,
    });
  } catch (error) {
    return responderError(res, error);
  }
});

// ======================================================
// FINALIZAR SESIÓN Y REGISTRAR PEDIDO
// ======================================================

// Punto común para el retorno del navegador y el webhook. El resultado guardado
// en la sesión permite reutilizar el pedido cuando llega otra confirmación.
async function finalizarSesion(sesion) {
  if (
    sesion.livemode !== false ||
    sesion.payment_status !== "paid" ||
    sesion.status !== "complete" ||
    sesion.currency !== "eur"
  ) {
    throw errorPedido(
      "Stripe todavía no ha confirmado el pago de prueba.",
      409,
    );
  }

  // El identificador de Stripe debe corresponder a una sesión local.
  // Se compara el importe cobrado con el total en céntimos guardado al cotizar.
  const conexion = await pool.getConnection();

  try {
    await conexion.beginTransaction();

    // FOR UPDATE serializa el retorno del navegador y los webhooks para la
    // misma sesión local. Los segundos intentos leen el resultado ya guardado.
    const [filas] = await conexion.execute(
      `SELECT *
       FROM sesiones_pago_stripe
       WHERE session_id = ?
       FOR UPDATE`,
      [sesion.id],
    );

    const fila = filas[0];

    if (!fila) {
      throw errorPedido("Sesión de pago desconocida.", 404);
    }

    if (sesion.amount_total !== Number(fila.total_centimos)) {
      throw errorPedido(
        "El importe de Stripe no coincide con el pedido.",
        409,
      );
    }

    // Si ya se registró, devolvemos el mismo pedido.
    // El resultado se guarda junto al pedido y el descuento en un commit. Una confirmación posterior reutiliza ese resultado bajo el mismo bloqueo.
    if (fila.resultado) {
      await conexion.commit();

      return json(fila.resultado);
    }

    if (fila.incidencia) {
      const error = errorPedido(fila.incidencia, 409);

      error.incidenciaPago = true;

      throw error;
    }

    const { pedido, cotizacion } = json(fila.datos);

    // Permite deshacer el registro y sus descuentos sin perder la posibilidad
    // de guardar una incidencia de pago en esta misma transacción.
    await conexion.query("SAVEPOINT antes_de_registrar");

    let registrado;

    try {
      registrado = await registrarPedido(
        conexion,
        pedido,
        fila.usuario_id,
        fila.sesion_invitado_hash,
        cotizacion,
      );

      if (
        Math.round(registrado.total * 100) !==
        Number(fila.total_centimos)
      ) {
        throw errorPedido(
          "El importe del pedido no coincide con el pago.",
          409,
        );
      }
    } catch (error) {
      if (![404, 409].includes(error.estado)) {
        throw error;
      }

      // Deshace la cabecera, las líneas y el descuento de stock que se hayan
      // escrito después del punto de guardado, antes de registrar la incidencia.
      await conexion.query(
        "ROLLBACK TO SAVEPOINT antes_de_registrar",
      );

      // La incidencia se conserva para revisión cuando el pago ya se aceptó pero el pedido no pudo registrarse. El reembolso, si procede, se tramita manualmente.
      const mensaje =
        "Pago de prueba aceptado, pero no se pudo registrar " +
        "el pedido. Requiere revisión y, si procede, " +
        "reembolso en Stripe.";

      await conexion.execute(
        `UPDATE sesiones_pago_stripe
         SET incidencia = ?
         WHERE session_id = ?`,
        [mensaje, sesion.id],
      );

      await conexion.commit();

      console.error(
        "Incidencia de pago Stripe:",
        sesion.id,
        error.message,
      );

      const incidencia = errorPedido(mensaje, 409);

      incidencia.incidenciaPago = true;

      throw incidencia;
    }

    const resultado = {
      ...registrado,
      cliente: pedido.datos,
      tipoEnvio: pedido.tipoEnvio,
      metodoPago: "tarjeta",
      costeEnvio: registrado.gastosEnvio,
      estadoPago: "pagado",
    };

    await conexion.execute(
      `UPDATE sesiones_pago_stripe
       SET resultado = ?
       WHERE session_id = ?`,
      [JSON.stringify(resultado), sesion.id],
    );

    await conexion.commit();

    return resultado;
  } catch (error) {
    await conexion.rollback().catch(() => {});

    if (
      !error.incidenciaPago &&
      (error.estado === 409 || error.estado === 404)
    ) {
      console.error(
        "Pago de prueba que requiere revisión:",
        sesion.id,
        error.message,
      );
    }

    throw error;
  } finally {
    conexion.release();
  }
}

// ======================================================
// CONFIRMAR PAGO DESDE REACT
// ======================================================

// Recibe sessionId. Verifica que corresponde al usuario o al invitado que inició el pago antes de consultar la sesión a Stripe y devolver el pedido.
router.post("/confirmar", async (req, res) => {
  try {
    const { sessionId } = req.body || {};

    if (
      typeof sessionId !== "string" ||
      !/^cs_test_[a-zA-Z0-9]+$/.test(sessionId) ||
      sessionId.length > 255
    ) {
      throw errorPedido("Identificador de pago no válido.");
    }

    const [filas] = await pool.execute(
      `SELECT usuario_id, sesion_invitado_hash
       FROM sesiones_pago_stripe
       WHERE session_id = ?`,
      [sessionId],
    );

    const fila = filas[0];

    const usuarioId = await obtenerUsuarioAutenticado(req);

    const token = obtenerTokenSesion(req);

    const autorizado =
      fila &&
      (fila.usuario_id !== null
        ? usuarioId !== null &&
          String(fila.usuario_id) === String(usuarioId)
        : token &&
          calcularHash(token) === fila.sesion_invitado_hash);

    if (!autorizado) {
      throw errorPedido(
        "No tienes acceso a esta sesión de pago.",
        403,
      );
    }

    const sesion = await clienteStripe()
      .checkout.sessions.retrieve(sessionId);

    const pedido = await finalizarSesion(sesion);

    return res.json({ pedido });
  } catch (error) {
    return responderError(res, error);
  }
});

// ======================================================
// WEBHOOK DE STRIPE
// ======================================================

// Stripe firma el cuerpo HTTP original. Tras verificar la firma, el webhook verifica el pago con Stripe y delega el registro en finalizarSesion.
export async function webhookStripe(req, res) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET;

  if (!secreto) {
    return res.status(503).send("Webhook no configurado");
  }

  let stripe;
  let evento;

  try {
    stripe = clienteStripe();

    evento = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      secreto,
    );
  } catch {
    return res.status(400).send(
      "Firma del webhook no válida",
    );
  }

  try {
    if (
      evento.type === "checkout.session.completed" ||
      evento.type === "checkout.session.async_payment_succeeded"
    ) {
      const sesion = await stripe.checkout.sessions.retrieve(
        evento.data.object.id,
      );

      if (sesion.payment_status === "paid") {
        const [filas] = await pool.execute(
          `SELECT session_id
           FROM sesiones_pago_stripe
           WHERE session_id = ?`,
          [sesion.id],
        );

        if (filas.length) {
          await finalizarSesion(sesion);
        }
      }
    }

    return res.json({ recibido: true });
  } catch (error) {
    if (error.incidenciaPago) {
      return res.json({
        recibido: true,
        incidencia: true,
      });
    }

    console.error(
      "Error al procesar webhook:",
      error.message,
    );

    return res.status(500).send(
      "No se pudo procesar el evento",
    );
  }
}

export default router;
