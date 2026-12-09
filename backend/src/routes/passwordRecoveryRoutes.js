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
  } catch (error) {
    console.error("Error de conexión SMTP:", error);

    return res.status(503).json({
      error: "El servicio de correo no está disponible en este momento.",
    });
  }

  try {
    const [filas] = await pool.execute(
      `SELECT id, password_hash
         FROM usuarios
         WHERE email = ?
         LIMIT 1`,
      [correo],
    );

    const usuario = filas[0];

    // No revelamos si el correo está registrado.
    // Las cuentas exclusivas de Google no utilizan
    // contraseña local.
    if (!usuario?.password_hash) {
      return res.json({
        mensaje: RESPUESTA_GENERICA,
      });
    }

    // Evitamos enviar varios correos seguidos
    // a la misma cuenta.
    const [recientes] = await pool.execute(
      `SELECT token_hash
   FROM recuperaciones_contrasena
   WHERE usuario_id = ?
     AND creado_en >
       DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 MINUTE)
   LIMIT 1`,
      [usuario.id],
    );

    if (recientes.length > 0) {
      return res.json({
        mensaje: RESPUESTA_GENERICA,
      });
    }

    // Token aleatorio de 32 bytes.
    const token = randomBytes(32).toString("hex");

    // Guardamos únicamente su hash.
    const tokenHash = createHash("sha256").update(token).digest("hex");

    // Esta eliminación utiliza el hash recién generado; no revoca los enlaces
    // anteriores del usuario. La revocación se realiza al restablecer la clave.
    await pool.execute(
      `DELETE FROM recuperaciones_contrasena
   WHERE token_hash = ?`,
      [tokenHash],
    );

    await pool.execute(
      `INSERT INTO recuperaciones_contrasena
     (usuario_id, token_hash, creado_en, expira_en)
   VALUES (
     ?, ?,
     UTC_TIMESTAMP(),
     DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE)
   )`,
      [usuario.id, tokenHash],
    );

    // Construimos el enlace para React.
    const enlace = new URL("/restablecer-contrasena", process.env.FRONTEND_URL);

    enlace.searchParams.set("token", token);

    // Enviamos el correo.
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
    } catch (error) {
      console.error("Error al enviar el correo de recuperación:", error);

      // Se intenta limpiar el enlace tras el fallo de envío, pero resultado
      // no está definido en este ámbito (incidencia NG-B03 pendiente).
      await pool.execute(
        `DELETE FROM recuperaciones_contrasena
           WHERE id = ?`,
        [resultado.insertId],
      );
    }

    // Misma respuesta para correos existentes
    // y no existentes.
    return res.json({
      mensaje: RESPUESTA_GENERICA,
    });
  } catch (error) {
    console.error("Error al solicitar recuperación:", error);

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
      conexion = await pool.getConnection();

      // El bloqueo de la fila de recuperación coordina intentos sobre el mismo enlace.
      // El commit agrupa el nuevo hash de usuarios y la eliminación de sesiones y enlaces de recuperación.
      await conexion.beginTransaction();

      // Bloqueamos el registro mientras se utiliza
      // para impedir dos restablecimientos simultáneos.
      const [filas] = await conexion.execute(
        `SELECT
     r.token_hash,
     u.id AS usuarioId,
     u.password_hash AS passwordHash
   FROM recuperaciones_contrasena r
   INNER JOIN usuarios u
     ON u.id = r.usuario_id
   WHERE r.token_hash = ?
     AND r.expira_en > UTC_TIMESTAMP()
   LIMIT 1
   FOR UPDATE`,
        [tokenHash],
      );

      const usuario = filas[0];

      if (!usuario?.passwordHash) {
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
    } catch (error) {
      if (conexion) {
        await conexion.rollback().catch(() => {});
      }

      console.error("Error al restablecer contraseña:", error);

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
