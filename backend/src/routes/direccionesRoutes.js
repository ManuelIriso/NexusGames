/* Libreta privada de direcciones bajo /api/direcciones. ProfileAddress permite editarla y CheckoutPage utiliza sus datos para preparar la entrega. */

import { Router } from "express";
import { createHash } from "node:crypto";
import pool from "../config/db.js";

const router = Router();

// Nombre de la cookie de autenticación de Nexus Games.
const NOMBRE_COOKIE = "nexus_auth";

// Creamos errores controlados.
function crearError(mensaje, estado = 400) {
  const error = new Error(mensaje);
  error.estado = estado;
  return error;
}

// Enviamos mensajes de error sin exponer datos internos.
function responderError(res, error) {
  if (!error.estado) {
    console.error("Error en direcciones:", error);
  }

  return res.status(error.estado || 500).json({
    error: error.estado ? error.message : "No se pudo completar la operación.",
  });
}

// Validación de los campos del formulario.
// Normaliza los datos del formulario y aplica los requisitos también a clientes que llamen directamente a la API.
function validarDireccion(body) {
  const limites = {
    alias: 100,
    destinatario: 150,
    calle: 255,
    codigoPostal: 5,
    ciudad: 100,
    provincia: 100,
  };

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw crearError("Introduce los datos de la dirección.");
  }

  const datos = {};

  for (const [campo, maximo] of Object.entries(limites)) {
    const valor = body[campo];

    if (typeof valor !== "string" || !valor.trim()) {
      throw crearError(`El campo ${campo} es obligatorio.`);
    }

    datos[campo] = valor.trim();

    if (datos[campo].length > maximo) {
      throw crearError(`El campo ${campo} es demasiado largo.`);
    }
  }

  if (!/^\d{5}$/.test(datos.codigoPostal)) {
    throw crearError("El código postal debe tener cinco dígitos.");
  }

  return datos;
}

// Comprobamos que el ID sea válido.
function validarId(id) {
  const numero = Number(id);

  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw crearError("Identificador de dirección no válido.");
  }

  return numero;
}

// Ejecutamos operaciones que requieren una transacción.
// Ejecuta la operación con una conexión compartida por sus consultas. Confirma los cambios juntos, revierte en caso de error y devuelve la conexión al pool.
async function ejecutarTransaccion(operacion) {
  const conexion = await pool.getConnection();

  try {
    await conexion.beginTransaction();

    const resultado = await operacion(conexion);

    await conexion.commit();

    return resultado;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

// =====================================================
// SEGURIDAD
// Comprobamos la sesión antes de cualquier operación.
// =====================================================

// Convierte una cookie de sesión vigente en el identificador de usuario que delimita las consultas a direcciones.
router.use(async (req, res, next) => {
  const token = req.cookies?.[NOMBRE_COOKIE];

  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(401).json({
      error: "Debes iniciar sesión para gestionar tus direcciones.",
    });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");

  try {
    const [sesiones] = await pool.execute(
      `SELECT usuario_id
       FROM sesiones_usuario
       WHERE token_hash = ?
         AND expira_en > UTC_TIMESTAMP()
       LIMIT 1`,
      [tokenHash],
    );

    if (sesiones.length === 0) {
      return res.status(401).json({
        error: "Tu sesión ha caducado. Inicia sesión nuevamente.",
      });
    }

    // El ID procede de la sesión verificada, no de React.
    req.usuarioId = sesiones[0].usuario_id;

    next();
  } catch (error) {
    return responderError(res, error);
  }
});

// =====================================================
// GET /api/direcciones
// Consultar las direcciones del usuario.
// =====================================================

router.get("/", async (req, res) => {
  try {
    const [direcciones] = await pool.execute(
      `SELECT
         id,
         alias,
         destinatario,
         calle,
         codigo_postal AS codigoPostal,
         ciudad,
         provincia,
         predeterminada
       FROM direcciones
       WHERE usuario_id = ?
       ORDER BY predeterminada DESC, id DESC`,
      [req.usuarioId],
    );

    // Convertimos los valores TINYINT de MySQL a booleanos.
    res.json(
      direcciones.map((direccion) => ({
        ...direccion,
        predeterminada: Boolean(direccion.predeterminada),
      })),
    );
  } catch (error) {
    responderError(res, error);
  }
});

// =====================================================
// POST /api/direcciones
// Añadir una nueva dirección.
// =====================================================

// Bloquea al titular en usuarios mientras comprueba si esta es su primera dirección y la inserta.
router.post("/", async (req, res) => {
  try {
    const datos = validarDireccion(req.body);

    const resultado = await ejecutarTransaccion(async (conexion) => {
      // Bloqueamos el usuario mientras gestionamos sus direcciones.
      await conexion.execute(
        "SELECT id FROM usuarios WHERE id = ? FOR UPDATE",
        [req.usuarioId],
      );

      const [existentes] = await conexion.execute(
        "SELECT id FROM direcciones WHERE usuario_id = ? LIMIT 1",
        [req.usuarioId],
      );

      // La primera dirección se marca como predeterminada.
      const predeterminada = existentes.length === 0;

      const [insercion] = await conexion.execute(
        `INSERT INTO direcciones (
           usuario_id, alias, destinatario, calle,
           codigo_postal, ciudad, provincia, predeterminada
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.usuarioId,
          datos.alias,
          datos.destinatario,
          datos.calle,
          datos.codigoPostal,
          datos.ciudad,
          datos.provincia,
          predeterminada,
        ],
      );

      return {
        id: insercion.insertId,
        ...datos,
        predeterminada,
      };
    });

    res.status(201).json({
      mensaje: "Dirección guardada correctamente.",
      direccion: resultado,
    });
  } catch (error) {
    responderError(res, error);
  }
});

// =====================================================
// PUT /api/direcciones/:id
// Modificar una dirección existente.
// =====================================================

router.put("/:id", async (req, res) => {
  try {
    const id = validarId(req.params.id);
    const datos = validarDireccion(req.body);

    const [resultado] = await pool.execute(
      `UPDATE direcciones
       SET alias = ?,
           destinatario = ?,
           calle = ?,
           codigo_postal = ?,
           ciudad = ?,
           provincia = ?
       WHERE id = ? AND usuario_id = ?`,
      [
        datos.alias,
        datos.destinatario,
        datos.calle,
        datos.codigoPostal,
        datos.ciudad,
        datos.provincia,
        id,
        req.usuarioId,
      ],
    );

    if (resultado.affectedRows === 0) {
      throw crearError("Dirección no encontrada.", 404);
    }

    res.json({
      mensaje: "Dirección actualizada correctamente.",
    });
  } catch (error) {
    responderError(res, error);
  }
});

// =====================================================
// PATCH /api/direcciones/:id/predeterminada
// Seleccionar la dirección principal.
// =====================================================

// Cambia la dirección predeterminada en dos actualizaciones de direcciones dentro de una única transacción.
router.patch("/:id/predeterminada", async (req, res) => {
  try {
    const id = validarId(req.params.id);

    await ejecutarTransaccion(async (conexion) => {
      await conexion.execute(
        "SELECT id FROM usuarios WHERE id = ? FOR UPDATE",
        [req.usuarioId],
      );

      // Comprobamos que la dirección pertenece al usuario.
      const [direcciones] = await conexion.execute(
        `SELECT id FROM direcciones
         WHERE id = ? AND usuario_id = ?`,
        [id, req.usuarioId],
      );

      if (direcciones.length === 0) {
        throw crearError("Dirección no encontrada.", 404);
      }

      // Desmarcamos las anteriores.
      await conexion.execute(
        `UPDATE direcciones
         SET predeterminada = FALSE
         WHERE usuario_id = ?`,
        [req.usuarioId],
      );

      // Marcamos la nueva dirección principal.
      await conexion.execute(
        `UPDATE direcciones
         SET predeterminada = TRUE
         WHERE id = ? AND usuario_id = ?`,
        [id, req.usuarioId],
      );
    });

    res.json({
      mensaje: "Dirección predeterminada actualizada.",
    });
  } catch (error) {
    responderError(res, error);
  }
});

// =====================================================
// DELETE /api/direcciones/:id
// Eliminar una dirección del usuario.
// =====================================================

// Elimina una dirección del titular. Si era la predeterminada, busca una sustituta y la marca en la misma transacción.
router.delete("/:id", async (req, res) => {
  try {
    const id = validarId(req.params.id);

    await ejecutarTransaccion(async (conexion) => {
      await conexion.execute(
        "SELECT id FROM usuarios WHERE id = ? FOR UPDATE",
        [req.usuarioId],
      );

      const [direcciones] = await conexion.execute(
        `SELECT id, predeterminada
         FROM direcciones
         WHERE id = ? AND usuario_id = ?`,
        [id, req.usuarioId],
      );

      if (direcciones.length === 0) {
        throw crearError("Dirección no encontrada.", 404);
      }

      const eraPredeterminada = Boolean(direcciones[0].predeterminada);

      await conexion.execute(
        `DELETE FROM direcciones
         WHERE id = ? AND usuario_id = ?`,
        [id, req.usuarioId],
      );

      // Si eliminamos la principal, elegimos otra disponible.
      if (eraPredeterminada) {
        const [restantes] = await conexion.execute(
          `SELECT id FROM direcciones
           WHERE usuario_id = ?
           ORDER BY id ASC
           LIMIT 1`,
          [req.usuarioId],
        );

        if (restantes.length > 0) {
          await conexion.execute(
            `UPDATE direcciones
             SET predeterminada = TRUE
             WHERE id = ? AND usuario_id = ?`,
            [restantes[0].id, req.usuarioId],
          );
        }
      }
    });

    res.json({
      mensaje: "Dirección eliminada correctamente.",
    });
  } catch (error) {
    responderError(res, error);
  }
});

export default router;
