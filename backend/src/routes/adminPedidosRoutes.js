
import { Router } from "express";
import { createHash } from "node:crypto";
import pool from "../config/db.js";

const router = Router();

const ESTADOS = [
  "pendiente",
  "en preparación",
  "enviado",
  "entregado",
  "cancelado",
];

// ==============================================
// SEGURIDAD: SOLO ADMINISTRADORES
// ==============================================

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

    next();
  } catch (error) {
    console.error("Error de autorización:", error);

    return res.status(500).json({
      error: "No se pudo verificar el acceso.",
    });
  }
});

// ==============================================
// GET /api/admin/pedidos
// Consultar todos los pedidos
// ==============================================

router.get("/", async (req, res) => {
  try {
    const [filas] = await pool.execute(
      `SELECT
         p.id,
         DATE_FORMAT(p.fecha, '%d/%m/%Y %H:%i') AS fecha,
         p.estado,
         p.nombre,
         p.apellidos,
         p.email,
         p.telefono,
         p.direccion,
         p.codigo_postal AS codigoPostal,
         p.ciudad,
         p.provincia,
         p.tipo_envio AS tipoEnvio,
         p.gastos_envio AS gastosEnvio,
         p.metodo_pago AS metodoPago,
         p.subtotal,
         p.total,
         lp.id AS lineaId,
         lp.producto_id AS productoId,
         lp.cantidad,
         lp.precio_unitario AS precioUnitario,
         pr.nombre AS nombreProducto
       FROM pedidos p
       LEFT JOIN lineas_pedido lp
         ON lp.pedido_id = p.id
       LEFT JOIN productos pr
         ON pr.id = lp.producto_id
       ORDER BY p.fecha DESC, p.id DESC, lp.id`
    );

    const pedidos = new Map();

    for (const fila of filas) {
      if (!pedidos.has(fila.id)) {
        pedidos.set(fila.id, {
          id: fila.id,
          fecha: fila.fecha,
          estado: fila.estado,

          cliente: {
            nombre: fila.nombre,
            apellidos: fila.apellidos,
            email: fila.email,
            telefono: fila.telefono,
            direccion: fila.direccion,
            codigoPostal: fila.codigoPostal,
            ciudad: fila.ciudad,
            provincia: fila.provincia,
          },

          tipoEnvio: fila.tipoEnvio,
          gastosEnvio: Number(fila.gastosEnvio),
          metodoPago: fila.metodoPago,
          subtotal: Number(fila.subtotal),
          total: Number(fila.total),
          productos: [],
        });
      }

      if (fila.lineaId !== null) {
        pedidos.get(fila.id).productos.push({
          id: fila.productoId,
          nombre:
            fila.nombreProducto ||
            `Producto #${fila.productoId}`,
          cantidad: Number(fila.cantidad),
          precio: Number(fila.precioUnitario),
        });
      }
    }

    return res.json([...pedidos.values()]);
  } catch (error) {
    console.error("Error al consultar pedidos:", error);

    return res.status(500).json({
      error: "No se pudieron consultar los pedidos.",
    });
  }
});

// ==============================================
// PATCH /api/admin/pedidos/:id/estado
// Actualizar el estado de un pedido
// ==============================================

router.patch("/:id/estado", async (req, res) => {
  const id = Number(req.params.id);

  const estado =
    typeof req.body?.estado === "string"
      ? req.body.estado.trim().toLowerCase()
      : "";

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      error: "El identificador del pedido no es válido.",
    });
  }

  if (!ESTADOS.includes(estado)) {
    return res.status(400).json({
      error: "El estado seleccionado no es válido.",
    });
  }

  let conexion;

  try {
    conexion = await pool.getConnection();
    await conexion.beginTransaction();

    const [filas] = await conexion.execute(
      `SELECT id, estado
       FROM pedidos
       WHERE id = ?
       FOR UPDATE`,
      [id]
    );

    if (filas.length === 0) {
      await conexion.rollback();

      return res.status(404).json({
        error: "El pedido no existe.",
      });
    }

    const estadoAnterior = String(
      filas[0].estado
    ).toLowerCase();

    // No permitimos reactivar pedidos cancelados.
    // Evitamos descontar el inventario dos veces.
    if (
      estadoAnterior === "cancelado" &&
      estado !== "cancelado"
    ) {
      await conexion.rollback();

      return res.status(409).json({
        error: "No se puede reactivar un pedido cancelado.",
      });
    }

    // Al cancelar un pedido devolvemos sus
    // unidades al inventario una sola vez.
    if (
      estado === "cancelado" &&
      estadoAnterior !== "cancelado"
    ) {
      const [lineas] = await conexion.execute(
        `SELECT producto_id, cantidad
         FROM lineas_pedido
         WHERE pedido_id = ?
         ORDER BY producto_id`,
        [id]
      );

      for (const linea of lineas) {
        await conexion.execute(
          `UPDATE productos
           SET stock = stock + ?
           WHERE id = ?`,
          [linea.cantidad, linea.producto_id]
        );
      }
    }

    await conexion.execute(
      `UPDATE pedidos
       SET estado = ?
       WHERE id = ?`,
      [estado, id]
    );

    await conexion.commit();

    return res.json({
      mensaje: "Estado del pedido actualizado.",
      pedido: {
        id,
        estado,
      },
    });
  } catch (error) {
    if (conexion) {
      try {
        await conexion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir el cambio:",
          errorRollback
        );
      }
    }

    console.error(
      "Error al actualizar el pedido:",
      error
    );

    return res.status(500).json({
      error: "No se pudo actualizar el estado.",
    });
  } finally {
    if (conexion) conexion.release();
  }
});

export default router;
