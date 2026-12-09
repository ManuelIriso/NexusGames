/* Router alternativo de recuperación conservado en el proyecto. El flujo que usa React se atiende en passwordRecoveryRoutes.js. */

// Implementación alternativa de recuperación. server.js registra primero
// passwordRecoveryRoutes, cuyos manejadores responden a estas mismas rutas.
import "dotenv/config";

import { Router } from "express";
import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import nodemailer from "nodemailer";

import pool from "../config/db.js";

const router = Router();

const MINUTOS_VALIDEZ = 15;

const MENSAJE_GENERICO =
  "Si existe una cuenta con ese correo y contraseña local, " +
  "recibirás un enlace para restablecerla.";

// Limitamos las solicitudes para evitar abusos.
const limitarSolicitudes = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Has realizado demasiadas solicitudes. Inténtalo más tarde.",
  },
});

const limitarRestablecimientos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Demasiados intentos. Inténtalo más tarde.",
  },
});

function calcularHash(texto) {
  return createHash("sha256").update(texto).digest("hex");
}

function correoConfigurado() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.FRONTEND_URL,
  );
}

function crearTransporteCorreo() {
  const puerto = Number(process.env.SMTP_PORT || 465);

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: puerto,
    secure: puerto === 465,
    requireTLS: puerto === 587,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function remitente() {
  return process.env.SMTP_FROM || `Nexus Games <${process.env.SMTP_USER}>`;
}

// ====================================================
// POST /api/auth/solicitar-recuperacion
// Enviamos un enlace temporal al correo del usuario.
// ====================================================

// Busca la cuenta y sustituye los registros anteriores de recuperación en una transacción. Después intenta enviar el enlace.
router.post("/solicitar-recuperacion", limitarSolicitudes, async (req, res) => {
  const email = req.body?.email;

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      error: "Introduce una dirección de correo válida.",
    });
  }

  // Si todavía no hay SMTP configurado, avisamos.
  if (!correoConfigurado()) {
    return res.status(503).json({
      error: "El envío de correos aún no está configurado.",
    });
  }

  const correo = email.trim().toLowerCase();

  try {
    // Buscamos una cuenta con contraseña local.
    // Las cuentas exclusivas de Google no usan este flujo.
    const [usuarios] = await pool.execute(
      `SELECT id, password_hash
         FROM usuarios
         WHERE LOWER(email) = ?
         LIMIT 1`,
      [correo],
    );

    if (usuarios.length > 0 && usuarios[0].password_hash) {
      const usuarioId = usuarios[0].id;

      // Token aleatorio, difícil de adivinar.
      const token = randomBytes(32).toString("hex");

      // En MySQL almacenamos solamente su hash.
      const tokenHash = calcularHash(token);

      const conexion = await pool.getConnection();

      try {
        await conexion.beginTransaction();

        // Invalidamos solicitudes anteriores de esta cuenta.
        await conexion.execute(
          `DELETE FROM recuperaciones_contrasena
             WHERE usuario_id = ?`,
          [usuarioId],
        );

        // Guardamos un enlace válido durante 15 minutos.
        await conexion.execute(
          `INSERT INTO recuperaciones_contrasena
               (token_hash, usuario_id, expira_en)
             VALUES (
               ?,
               ?,
               DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
             )`,
          [tokenHash, usuarioId],
        );

        await conexion.commit();
      } catch (error) {
        await conexion.rollback();
        throw error;
      } finally {
        conexion.release();
      }

      // Construimos la URL desde una dirección conocida.
      // No utilizamos la cabecera Host del navegador.
      const enlace = new URL(
        "/restablecer-contrasena",
        process.env.FRONTEND_URL,
      );

      enlace.searchParams.set("token", token);

      try {
        const transporte = crearTransporteCorreo();

        await transporte.sendMail({
          from: remitente(),
          to: correo,
          subject: "Nexus Games - Recuperar contraseña",
          text: [
            "Hola:",
            "",
            "Se ha solicitado restablecer la contraseña de tu cuenta de Nexus Games.",
            "",
            "Puedes crear una nueva contraseña desde este enlace:",
            enlace.toString(),
            "",
            `El enlace caduca en ${MINUTOS_VALIDEZ} minutos y solo se puede utilizar una vez.`,
            "",
            "Si no has solicitado este cambio, ignora el mensaje.",
            "",
            "Nexus Games",
          ].join("\n"),
        });
      } catch (error) {
        console.error("No se pudo enviar el correo de recuperación:", error);

        // Eliminamos el enlace si no se ha enviado.
        await pool
          .execute(
            `DELETE FROM recuperaciones_contrasena
               WHERE token_hash = ?`,
            [tokenHash],
          )
          .catch((errorBorrado) => {
            console.error("No se pudo limpiar el token:", errorBorrado);
          });
      }
    }

    // Nunca revelamos si el correo está registrado.
    return res.json({
      mensaje: MENSAJE_GENERICO,
    });
  } catch (error) {
    console.error("Error en recuperación:", error);

    return res.status(500).json({
      error: "No se pudo procesar la solicitud.",
    });
  }
});

// ====================================================
// POST /api/auth/restablecer-contrasena
// Validamos el token y cambiamos la contraseña.
// ====================================================

router.post(
  "/restablecer-contrasena",
  limitarRestablecimientos,
  async (req, res) => {
    const { token, nuevaContrasena } = req.body || {};

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({
        error: "El enlace de recuperación no es válido.",
      });
    }

    if (
      typeof nuevaContrasena !== "string" ||
      nuevaContrasena.length < 8 ||
      Buffer.byteLength(nuevaContrasena, "utf8") > 72
    ) {
      return res.status(400).json({
        error:
          "La nueva contraseña debe tener al menos 8 caracteres y un máximo de 72 bytes.",
      });
    }

    const tokenHash = calcularHash(token);

    let conexion;
    let emailUsuario = null;

    try {
      conexion = await pool.getConnection();
      // El cambio de contraseña, el consumo de enlaces y la revocación de sesiones se confirman juntos.
      await conexion.beginTransaction();

      // Bloqueamos el token para impedir usos simultáneos.
      const [solicitudes] = await conexion.execute(
        `SELECT usuario_id
         FROM recuperaciones_contrasena
         WHERE token_hash = ?
           AND expira_en > UTC_TIMESTAMP()
         FOR UPDATE`,
        [tokenHash],
      );

      if (solicitudes.length === 0) {
        await conexion.rollback();

        return res.status(400).json({
          error:
            "El enlace ha caducado o ya se ha utilizado. Solicita uno nuevo.",
        });
      }

      const usuarioId = solicitudes[0].usuario_id;

      const [usuarios] = await conexion.execute(
        `SELECT email, password_hash
         FROM usuarios
         WHERE id = ?
         FOR UPDATE`,
        [usuarioId],
      );

      if (usuarios.length === 0 || !usuarios[0].password_hash) {
        await conexion.rollback();

        return res.status(400).json({
          error: "No se puede utilizar este enlace.",
        });
      }

      emailUsuario = usuarios[0].email;

      // Guardamos solamente el hash bcrypt.
      const nuevoHash = await bcrypt.hash(nuevaContrasena, 12);

      await conexion.execute(
        `UPDATE usuarios
         SET password_hash = ?
         WHERE id = ?`,
        [nuevoHash, usuarioId],
      );

      // El token es de un solo uso.
      await conexion.execute(
        `DELETE FROM recuperaciones_contrasena
         WHERE usuario_id = ?`,
        [usuarioId],
      );

      // Por seguridad cerramos todas las sesiones.
      await conexion.execute(
        `DELETE FROM sesiones_usuario
         WHERE usuario_id = ?`,
        [usuarioId],
      );

      await conexion.commit();

      // Enviamos un aviso de seguridad.
      // Si falla este correo, NO revertimos el cambio.
      if (correoConfigurado() && emailUsuario) {
        try {
          await crearTransporteCorreo().sendMail({
            from: remitente(),
            to: emailUsuario,
            subject: "Nexus Games - Contraseña actualizada",
            text: [
              "Hola:",
              "",
              "La contraseña de tu cuenta de Nexus Games se ha actualizado correctamente.",
              "",
              "Si no has realizado este cambio, contacta con el responsable de la tienda.",
              "",
              "Nexus Games",
            ].join("\n"),
          });
        } catch (errorCorreo) {
          console.error("No se pudo enviar el aviso de cambio:", errorCorreo);
        }
      }

      return res.json({
        mensaje:
          "Contraseña restablecida correctamente. Ya puedes iniciar sesión.",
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
      if (conexion) conexion.release();
    }
  },
);

export default router;
