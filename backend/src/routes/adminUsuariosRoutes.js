/* AdminUsers consume esta API para consultar usuarios y modificar roles. El middleware verifica la sesión y la autorización del administrador. */


import { Router } from "express";
import { createHash } from "node:crypto";
import pool from "../config/db.js";

const router = Router();

// ==========================================
// SEGURIDAD: SOLO ADMINISTRADORES
// ==========================================

router.use(async (req, res, next) => {
  try {
    const token = req.cookies?.nexus_auth;

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/.test(token)
    ) {
      return res.status(401).json({
        error: "Debes iniciar sesión.",
      });
    }

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const [filas] = await pool.execute(
      `SELECT u.id, u.rol
       FROM sesiones_usuario s
       INNER JOIN usuarios u
         ON u.id = s.usuario_id
       WHERE s.token_hash = ?
         AND s.expira_en > UTC_TIMESTAMP()
       LIMIT 1`,
      [tokenHash]
    );

    if (filas.length === 0) {
      return res.status(401).json({
        error: "La sesión no es válida.",
      });
    }

    if (filas[0].rol !== "admin") {
      return res.status(403).json({
        error: "No tienes permisos de administrador.",
      });
    }

    // Identificamos al administrador que realiza la petición.
    req.adminId = Number(filas[0].id);

    next();
  } catch (error) {
    console.error("Error al verificar administrador:", error);

    return res.status(500).json({
      error: "No se pudo verificar el acceso.",
    });
  }
});

// ==========================================
// GET /api/admin/usuarios
// Consultar cuentas registradas
// ==========================================

// Devuelve usuarios con un recuento de sus pedidos calculado en MySQL.
router.get("/", async (req, res) => {
  try {
    const [filas] = await pool.execute(
      `SELECT
         u.id,
         u.nombre,
         u.apellidos,
         u.email,
         u.telefono,
         DATE_FORMAT(
           u.fecha_registro,
           '%d/%m/%Y %H:%i'
         ) AS fechaRegistro,
         u.rol,
         CASE
           WHEN u.google_sub IS NOT NULL THEN 'Google'
           ELSE 'Correo electrónico'
         END AS tipoCuenta,
         (
           SELECT COUNT(*)
           FROM pedidos p
           WHERE p.usuario_id = u.id
         ) AS totalPedidos
       FROM usuarios u
       ORDER BY u.id DESC`
    );

    const usuarios = filas.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      apellidos: fila.apellidos,
      email: fila.email,
      telefono: fila.telefono,
      fechaRegistro: fila.fechaRegistro,
      rol: fila.rol,
      tipoCuenta: fila.tipoCuenta,
      totalPedidos: Number(fila.totalPedidos),
    }));

    return res.json({
      adminId: req.adminId,
      usuarios,
    });
  } catch (error) {
    console.error("Error al consultar usuarios:", error);

    return res.status(500).json({
      error: "No se pudieron consultar los usuarios.",
    });
  }
});

// ==========================================
// PATCH /api/admin/usuarios/:id/rol
// Modificar permisos de otra cuenta
// ==========================================

// Valida el rol solicitado y modifica el usuario identificado en la URL.
router.patch("/:id/rol", async (req, res) => {
  const id = Number(req.params.id);
  const rol = req.body?.rol;

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      error: "El identificador del usuario no es válido.",
    });
  }

  if (!["cliente", "admin"].includes(rol)) {
    return res.status(400).json({
      error: "El rol seleccionado no es válido.",
    });
  }

  // Un administrador no puede cambiar sus propios permisos.
  if (id === req.adminId) {
    return res.status(403).json({
      error: "No puedes modificar tu propio rol.",
    });
  }

  try {
    const [usuarios] = await pool.execute(
      `SELECT id, rol
       FROM usuarios
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    if (usuarios.length === 0) {
      return res.status(404).json({
        error: "El usuario no existe.",
      });
    }

    if (usuarios[0].rol === rol) {
      return res.json({
        mensaje: "El usuario ya tiene ese rol.",
        usuario: { id, rol },
      });
    }

    await pool.execute(
      `UPDATE usuarios
       SET rol = ?
       WHERE id = ?`,
      [rol, id]
    );

    return res.json({
      mensaje: "Permisos actualizados correctamente.",
      usuario: { id, rol },
    });
  } catch (error) {
    console.error("Error al modificar rol:", error);

    return res.status(500).json({
      error: "No se pudieron actualizar los permisos.",
    });
  }
});

export default router;
