import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { createHash, randomBytes } from "node:crypto";
import pool from "../config/db.js";

const router = Router();
const googleClient = new OAuth2Client();

const COOKIE = "nexus_auth";
const DURACION_DIAS = 7;
const DURACION_MS = DURACION_DIAS * 24 * 60 * 60 * 1000;

// Configuración de las cookies de autenticación.
const opcionesCookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api",
};

// Limitamos los intentos de acceso y registro.
const limitarIntentos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Demasiados intentos. Inténtalo en unos minutos.",
  },
});

// Generamos el hash de un token de sesión.
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

// Normalizamos los correos electrónicos.
const emailNormalizado = (email) =>
  String(email || "")
    .trim()
    .toLowerCase();

const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Devolvemos únicamente los datos públicos del usuario.
function usuarioPublico(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    apellidos: fila.apellidos,
    email: fila.email,
    telefono: fila.telefono || "",
    proveedor: fila.google_sub ? "google" : "local",
  };
}

// Creamos una sesión persistente en MySQL.
async function crearSesion(res, usuarioId) {
  const token = randomBytes(32).toString("hex");

  const expira = new Date(Date.now() + DURACION_MS)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");

  await pool.execute(
    `INSERT INTO sesiones_usuario
      (usuario_id, token_hash, expira_en)
     VALUES (?, ?, ?)`,
    [usuarioId, hashToken(token), expira],
  );

  // Guardamos el token en una cookie protegida.
  res.cookie(COOKIE, token, {
    ...opcionesCookie,
    maxAge: DURACION_MS,
  });
}

// Comprobamos si el navegador tiene un token válido.
function cookieValida(req) {
  const token = req.cookies?.[COOKIE];

  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token)
    ? token
    : null;
}

// Gestionamos errores de base de datos.
function errorControlado(res, error, lugar) {
  if (error?.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      error: "Ese correo o cuenta de Google ya están registrados.",
    });
  }

  console.error(`Error en ${lugar}:`, error);

  return res.status(500).json({
    error: "Error interno del servidor.",
  });
}

// =====================================================
// POST /api/auth/registro
// Registro mediante correo y contraseña.
// =====================================================

router.post("/registro", limitarIntentos, async (req, res) => {
  const { nombreCompleto, email, password } = req.body || {};

  const nombreLimpio =
    typeof nombreCompleto === "string"
      ? nombreCompleto.trim().replace(/\s+/g, " ")
      : "";

  const partes = nombreLimpio.split(" ");
  const correo = emailNormalizado(email);

  // Comprobamos nombre y apellidos.
  if (
    partes.length < 2 ||
    partes[0].length > 100 ||
    partes.slice(1).join(" ").length > 150
  ) {
    return res.status(400).json({
      error: "Introduce tu nombre y apellidos.",
    });
  }

  // Validamos el correo.
  if (correo.length > 150 || !formatoEmail.test(correo)) {
    return res.status(400).json({
      error: "Correo electrónico no válido.",
    });
  }

  // Validamos la contraseña.
  if (
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      error: "La contraseña debe tener entre 8 y 72 bytes.",
    });
  }

  try {
    // Nunca guardamos contraseñas en texto plano.
    const hash = await bcrypt.hash(password, 12);

    // Registramos el usuario en MySQL.
    const [resultado] = await pool.execute(
      `INSERT INTO usuarios
        (nombre, apellidos, email, password_hash)
       VALUES (?, ?, ?, ?)`,
      [partes[0], partes.slice(1).join(" "), correo, hash],
    );

    // Iniciamos sesión después de registrarlo.
    await crearSesion(res, resultado.insertId);

    return res.status(201).json({
      mensaje: "Cuenta registrada correctamente.",
      usuario: {
        id: resultado.insertId,
        nombre: partes[0],
        apellidos: partes.slice(1).join(" "),
        email: correo,
        telefono: "",
        proveedor: "local",
      },
    });
  } catch (error) {
    return errorControlado(res, error, "registro");
  }
});

// =====================================================
// POST /api/auth/login
// Inicio de sesión con correo y contraseña.
// =====================================================

router.post("/login", limitarIntentos, async (req, res) => {
  const correo = emailNormalizado(req.body?.email);
  const password = req.body?.password;

  if (!formatoEmail.test(correo) || typeof password !== "string") {
    return res.status(400).json({
      error: "Correo y contraseña obligatorios.",
    });
  }

  try {
    // Buscamos el usuario por correo.
    const [filas] = await pool.execute(
      `SELECT
         id, nombre, apellidos, email,
         telefono, password_hash, google_sub
       FROM usuarios
       WHERE email = ?
       LIMIT 1`,
      [correo],
    );

    const usuario = filas[0];

    // Comparamos la contraseña con su hash.
    const valido = usuario?.password_hash
      ? await bcrypt.compare(password, usuario.password_hash)
      : false;

    if (!valido) {
      return res.status(401).json({
        error: "Correo o contraseña incorrectos.",
      });
    }

    await crearSesion(res, usuario.id);

    return res.json({
      usuario: usuarioPublico(usuario),
    });
  } catch (error) {
    return errorControlado(res, error, "login");
  }
});

// =====================================================
// POST /api/auth/google
// Inicio de sesión mediante Google.
// =====================================================

router.post("/google", limitarIntentos, async (req, res) => {
  const credential = req.body?.credential;

  if (
    typeof credential !== "string" ||
    credential.length > 10000 ||
    !process.env.GOOGLE_CLIENT_ID
  ) {
    return res.status(400).json({
      error: "Acceso con Google no configurado.",
    });
  }

  let identidad;

  try {
    // Verificamos que el token procede de Google
    // y corresponde a nuestro cliente OAuth.
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    identidad = ticket.getPayload();
  } catch {
    return res.status(401).json({
      error: "Google no ha podido verificar tu identidad.",
    });
  }

  // Google debe haber confirmado el correo.
  if (
    !identidad?.sub ||
    !identidad.email_verified ||
    !formatoEmail.test(emailNormalizado(identidad.email))
  ) {
    return res.status(401).json({
      error: "Google no ha confirmado el correo de esta cuenta.",
    });
  }

  const correo = emailNormalizado(identidad.email);

  try {
    // Buscamos al usuario mediante el identificador
    // único de Google, no solamente por su correo.
    let [filas] = await pool.execute(
      `SELECT
         id, nombre, apellidos, email,
         telefono, google_sub
       FROM usuarios
       WHERE google_sub = ?
       LIMIT 1`,
      [identidad.sub],
    );

    let usuario = filas[0];

    // Si no existe, comprobamos que el correo
    // no pertenezca ya a una cuenta tradicional.
    if (!usuario) {
      const [mismoCorreo] = await pool.execute(
        `SELECT id
         FROM usuarios
         WHERE email = ?
         LIMIT 1`,
        [correo],
      );

      if (mismoCorreo.length) {
        return res.status(409).json({
          error:
            "Ya existe una cuenta con ese correo. " +
            "Accede con contraseña; la vinculación " +
            "con Google todavía no está disponible.",
        });
      }

      // Obtenemos el nombre de Google.
      const nombre = String(identidad.given_name || identidad.name || "Usuario")
        .trim()
        .slice(0, 100);

      const apellidos = String(identidad.family_name || "No indicado")
        .trim()
        .slice(0, 150);

      // Creamos la cuenta vinculada a Google.
      const [resultado] = await pool.execute(
        `INSERT INTO usuarios
          (nombre, apellidos, email, password_hash, google_sub)
         VALUES (?, ?, ?, NULL, ?)`,
        [nombre, apellidos, correo, identidad.sub],
      );

      usuario = {
        id: resultado.insertId,
        nombre,
        apellidos,
        email: correo,
        telefono: null,
        google_sub: identidad.sub,
      };
    }

    // Creamos una sesión propia de Nexus Games.
    await crearSesion(res, usuario.id);

    return res.json({
      usuario: usuarioPublico(usuario),
    });
  } catch (error) {
    return errorControlado(res, error, "Google");
  }
});

// =====================================================
// PATCH /api/auth/me
// Modificar datos del usuario autenticado.
// =====================================================

router.patch("/me", async (req, res) => {
  // Comprobamos la cookie de autenticación.
  const token = cookieValida(req);

  if (!token) {
    return res.status(401).json({
      error: "Debes iniciar sesión para modificar tus datos.",
    });
  }

  const { nombre, apellidos, telefono = "" } = req.body || {};

  // Validamos los datos.
  if (
    typeof nombre !== "string" ||
    !nombre.trim() ||
    nombre.trim().length > 100 ||
    typeof apellidos !== "string" ||
    !apellidos.trim() ||
    apellidos.trim().length > 150
  ) {
    return res.status(400).json({
      error: "Introduce un nombre y unos apellidos válidos.",
    });
  }

  if (
    typeof telefono !== "string" ||
    telefono.trim().length > 20 ||
    (telefono.trim() && !/^[+0-9()\s.-]+$/.test(telefono.trim()))
  ) {
    return res.status(400).json({
      error: "El teléfono introducido no es válido.",
    });
  }

  try {
    // Identificamos al usuario por su sesión válida,
    // nunca mediante un ID enviado desde React.
    const [sesiones] = await pool.execute(
      `SELECT usuario_id
       FROM sesiones_usuario
       WHERE token_hash = ?
         AND expira_en > UTC_TIMESTAMP()
       LIMIT 1`,
      [hashToken(token)],
    );

    if (sesiones.length === 0) {
      return res.status(401).json({
        error: "Tu sesión ha caducado. Inicia sesión nuevamente.",
      });
    }

    const usuarioId = sesiones[0].usuario_id;

    // Actualizamos únicamente los datos permitidos.
    await pool.execute(
      `UPDATE usuarios
       SET nombre = ?, apellidos = ?, telefono = ?
       WHERE id = ?`,
      [nombre.trim(), apellidos.trim(), telefono.trim() || null, usuarioId],
    );

    // Recuperamos los datos actualizados.
    const [usuarios] = await pool.execute(
      `SELECT id, nombre, apellidos, email, telefono, google_sub
       FROM usuarios
       WHERE id = ?
       LIMIT 1`,
      [usuarioId],
    );

    return res.json({
      mensaje: "Datos personales actualizados correctamente.",
      usuario: usuarioPublico(usuarios[0]),
    });
  } catch (error) {
    return errorControlado(res, error, "actualización de perfil");
  }
});

// =====================================================
// GET /api/auth/me
// Recupera el usuario que tiene una sesión iniciada.
// =====================================================

router.get("/me", async (req, res) => {
  const token = cookieValida(req);

  if (!token) {
    return res.json({ usuario: null });
  }

  try {
    const [filas] = await pool.execute(
      `SELECT
         u.id, u.nombre, u.apellidos,
         u.email, u.telefono, u.google_sub
       FROM sesiones_usuario s
       INNER JOIN usuarios u
         ON u.id = s.usuario_id
       WHERE s.token_hash = ?
         AND s.expira_en > UTC_TIMESTAMP()
       LIMIT 1`,
      [hashToken(token)],
    );

    return res.json({
      usuario: filas.length ? usuarioPublico(filas[0]) : null,
    });
  } catch (error) {
    return errorControlado(res, error, "sesión");
  }
});

// =====================================================
// POST /api/auth/logout
// Cierra la sesión del navegador.
// =====================================================

router.post("/logout", async (req, res) => {
  const token = cookieValida(req);

  try {
    if (token) {
      await pool.execute(
        `DELETE FROM sesiones_usuario
         WHERE token_hash = ?`,
        [hashToken(token)],
      );
    }

    // Eliminamos la cookie de autenticación.
    res.clearCookie(COOKIE, opcionesCookie);

    return res.json({
      mensaje: "Sesión cerrada.",
    });
  } catch (error) {
    return errorControlado(res, error, "cerrar sesión");
  }
});

export default router;
