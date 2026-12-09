/* Flujo principal de recuperación bajo /api/auth. Emite enlaces por correo y cambia la contraseña mediante un token temporal. server.js registra este router primero. */

import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import pool from "../config/db.js";

const router = Router();

const RESPUESTA_GENERICA =
  "Si existe una cuenta con ese correo y contraseña local, recibirás un enlace de recuperación.";

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_TOKEN = /^[a-f0-9]{64}$/;

// ================================================
// LIMITAR INTENTOS
// ================================================

const limitarSolicitudes = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Demasiados intentos. Prueba de nuevo en unos minutos.",
  },
});

const limitarRestablecimiento = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Demasiados intentos. Prueba de nuevo en unos minutos.",
  },
});

// ================================================
// CONFIGURACIÓN DEL CORREO
// ================================================

function crearTransporte() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM, FRONTEND_URL } =
    process.env;

  const puerto = Number(process.env.SMTP_PORT || 587);

  if (
    !SMTP_HOST ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !SMTP_FROM ||
    !FRONTEND_URL ||
    !Number.isInteger(puerto) ||
    puerto <= 0 ||
    puerto > 65535
  ) {
    return null;
  }

  try {
    const origen = new URL(FRONTEND_URL);

    if (!["http:", "https:"].includes(origen.protocol)) {
      return null;
    }
  } catch {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: puerto,
    secure: puerto === 465,
    requireTLS: puerto !== 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

// ================================================
// SOLICITAR RECUPERACIÓN
// POST /api/auth/solicitar-recuperacion
// ================================================

// Serializa la admisión por cuenta. El límite se comprueba antes de borrar
// enlaces y el reemplazo se confirma en una sola transacción.
async function registrarSolicitud(correo, tokenHash) {
  const conexion = await pool.getConnection();

  try {
    await conexion.beginTransaction();

    const [filas] = await conexion.execute(
      `SELECT id, password_hash
       FROM usuarios
       WHERE email = ?
       LIMIT 1
       FOR UPDATE`,
      [correo],
    );

    const usuario = filas[0];

    // Las cuentas sin contraseña local reciben la misma respuesta genérica.
    if (!usuario?.password_hash) {
      await conexion.rollback();
      return false;
    }

    // Consultamos el enlace más reciente después de bloquear la cuenta.
    // Si aún se aplica el límite, dejamos intactos todos sus enlaces.
    const [solicitudes] = await conexion.execute(
      `SELECT creado_en > DATE_SUB(CURRENT_TIMESTAMP(), INTERVAL 2 MINUTE) AS reciente
       FROM recuperaciones_contrasena
       WHERE usuario_id = ?
       ORDER BY creado_en DESC
       LIMIT 1`,
      [usuario.id],
    );
    const anterior = solicitudes[0];

    if (anterior?.reciente) {
      await conexion.rollback();
      return false;
    }

    if (anterior) {
      await conexion.execute(
        `DELETE FROM recuperaciones_contrasena WHERE usuario_id = ?`,
        [usuario.id],
      );
    }

    await conexion.execute(
      `INSERT INTO recuperaciones_contrasena (usuario_id, token_hash, expira_en)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))`,
      [usuario.id, tokenHash],
    );

    await conexion.commit();
    return true;
  } catch (error) {
    await conexion.rollback().catch(() => {});
    throw error;
  } finally {
    conexion.release();
  }
}

// Recibe el correo, busca la cuenta y registra en recuperaciones_contrasena el hash del token y su caducidad antes de intentar el envío.
router.post("/solicitar-recuperacion", limitarSolicitudes, async (req, res) => {
  const correo =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";

  if (correo.length > 150 || !FORMATO_EMAIL.test(correo)) {
    return res.status(400).json({
      error: "Introduce un correo válido.",
    });
  }

  const transporte = crearTransporte();

  if (!transporte) {
    return res.status(503).json({
      error: "El envío de correos no está configurado en el servidor.",
    });
  }

  // Comprobamos la conexión SMTP antes de consultar
  // si existe una cuenta con el correo introducido.
  try {
    await transporte.verify();
  } catch {
    console.error("Error de conexión SMTP en recuperación.");

    return res.status(503).json({
      error: "El servicio de correo no está disponible en este momento.",
    });
  }

  try {
    // Token aleatorio de 32 bytes.
    const token = randomBytes(32).toString("hex");

    // Guardamos únicamente su hash.
    const tokenHash = createHash("sha256").update(token).digest("hex");

    // Construimos el enlace para React.
    const enlace = new URL("/restablecer-contrasena", process.env.FRONTEND_URL);

    enlace.searchParams.set("token", token);

    if (!(await registrarSolicitud(correo, tokenHash))) {
      return res.json({ mensaje: RESPUESTA_GENERICA });
    }

    // El envío comienza después de confirmar y liberar la conexión de MySQL.
    try {
      await transporte.sendMail({
        from: process.env.SMTP_FROM,
        to: correo,
        subject: "Nexus Games - Recuperar contraseña",
        text:
          "Hemos recibido una solicitud para restablecer tu contraseña.\n\n" +
          `Abre este enlace: ${enlace.toString()}\n\n` +
          "El enlace caduca en 30 minutos y solo puede utilizarse una vez.\n" +
          "Si no solicitaste este cambio, ignora el mensaje.",
      });
    } catch {
      console.error("Error al enviar el correo de recuperación.");

      // El hash único identifica este intento aunque otra solicitud lo haya
      // reemplazado. La limpieza nunca restaura los enlaces anteriores.
      try {
        await pool.execute(
          `DELETE FROM recuperaciones_contrasena WHERE token_hash = ?`,
          [tokenHash],
        );
      } catch {
        console.error("No se pudo limpiar la solicitud de recuperación fallida.");
      }
    }

    // Misma respuesta para correos existentes
    // y no existentes.
    return res.json({
      mensaje: RESPUESTA_GENERICA,
    });
  } catch {
    console.error("Error al solicitar recuperación.");

    return res.status(500).json({
      error: "No se pudo tramitar la solicitud. Inténtalo de nuevo.",
    });
  }
});

// ================================================
// RESTABLECER CONTRASEÑA
// POST /api/auth/restablecer-contrasena
// ================================================

router.post(
  "/restablecer-contrasena",
  limitarRestablecimiento,
  async (req, res) => {
    const { token, nuevaContrasena } = req.body || {};

    if (typeof token !== "string" || !FORMATO_TOKEN.test(token)) {
      return res.status(400).json({
        error: "El enlace no es válido o ha caducado. Solicita otro.",
      });
    }

    const bytes =
      typeof nuevaContrasena === "string"
        ? Buffer.byteLength(nuevaContrasena, "utf8")
        : 0;

    if (bytes < 8 || bytes > 72) {
      return res.status(400).json({
        error: "La contraseña debe tener entre 8 y 72 bytes.",
      });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    let conexion;

    try {
      // Localiza al titular sin bloquear el enlace. Dentro de la transacción
      // se volverá a comprobar que ese mismo enlace continúa vigente.
      const [solicitudes] = await pool.execute(
        `SELECT usuario_id FROM recuperaciones_contrasena WHERE token_hash = ?`,
        [tokenHash],
      );
      const solicitud = solicitudes[0];

      if (!solicitud) {
        return res.status(400).json({
          error: "El enlace no es válido o ha caducado. Solicita otro.",
        });
      }

      conexion = await pool.getConnection();

      // Usa el mismo orden de bloqueo que la emisión: primero la cuenta y
      // después el enlace. El commit agrupa contraseña, sesiones y enlaces.
      await conexion.beginTransaction();

      const [filas] = await conexion.execute(
        `SELECT id AS usuarioId, password_hash AS passwordHash
         FROM usuarios
         WHERE id = ?
         FOR UPDATE`,
        [solicitud.usuario_id],
      );
      const usuario = filas[0];

      const [enlaces] = await conexion.execute(
        `SELECT token_hash
         FROM recuperaciones_contrasena
         WHERE token_hash = ?
           AND usuario_id = ?
           AND expira_en > UTC_TIMESTAMP()
         FOR UPDATE`,
        [tokenHash, solicitud.usuario_id],
      );

      if (!usuario?.passwordHash || enlaces.length === 0) {
        await conexion.rollback();

        return res.status(400).json({
          error: "El enlace no es válido o ha caducado. Solicita otro.",
        });
      }

      // La nueva contraseña debe ser diferente.
      const esLaMisma = await bcrypt.compare(
        nuevaContrasena,
        usuario.passwordHash,
      );

      if (esLaMisma) {
        await conexion.rollback();

        return res.status(400).json({
          error: "La nueva contraseña debe ser diferente de la anterior.",
        });
      }

      const nuevoHash = await bcrypt.hash(nuevaContrasena, 12);

      // Actualizamos la contraseña.
      const [resultado] = await conexion.execute(
        `UPDATE usuarios
         SET password_hash = ?
         WHERE id = ?
           AND password_hash = ?`,
        [nuevoHash, usuario.usuarioId, usuario.passwordHash],
      );

      if (resultado.affectedRows !== 1) {
        throw new Error("No se pudo actualizar la contraseña.");
      }

      // Cerramos todas las sesiones anteriores.
      await conexion.execute(
        `DELETE FROM sesiones_usuario
         WHERE usuario_id = ?`,
        [usuario.usuarioId],
      );

      // Invalidamos todos los enlaces pendientes.
      await conexion.execute(
        `DELETE FROM recuperaciones_contrasena
         WHERE usuario_id = ?`,
        [usuario.usuarioId],
      );

      await conexion.commit();

      return res.json({
        mensaje: "Contraseña actualizada. Ya puedes iniciar sesión.",
      });
    } catch {
      if (conexion) {
        await conexion.rollback().catch(() => {});
      }

      console.error("Error al restablecer contraseña.");

      return res.status(500).json({
        error: "No se pudo restablecer la contraseña.",
      });
    } finally {
      if (conexion) {
        conexion.release();
      }
    }
  },
);

export default router;
