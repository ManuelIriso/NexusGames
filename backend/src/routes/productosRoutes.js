/* API del catálogo público. App.jsx consume GET /api/productos para alimentar fichas, filtros y controles del carrito. */

import { Router } from "express";
import pool from "../config/db.js";

const router = Router();

// Obtener todos los productos activos.
// El listado combina productos activos con su categoría para que React pueda filtrar y presentar disponibilidad.
router.get("/", async (req, res) => {
  try {
    const [productos] = await pool.execute(`
      SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.precio,
        p.imagen,
        p.stock,
        c.nombre AS categoria
      FROM productos p
      INNER JOIN categorias c
        ON p.categoria_id = c.id
      WHERE p.activo = TRUE
      ORDER BY p.id
    `);

    res.json(productos);
  } catch (error) {
    console.error("Error al consultar productos:", error.message);

    res.status(500).json({
      error: "No se pudieron recuperar los productos",
    });
  }
});

// Obtener un producto por su ID.
// El detalle consulta un producto activo por identificador mediante un parámetro SQL.
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      error: "ID de producto no válido",
    });
  }

  try {
    const [productos] = await pool.execute(
      `SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.precio,
        p.imagen,
        p.stock,
        c.nombre AS categoria
       FROM productos p
       INNER JOIN categorias c
         ON p.categoria_id = c.id
       WHERE p.id = ? AND p.activo = TRUE`,
      [id],
    );

    if (productos.length === 0) {
      return res.status(404).json({
        error: "Producto no encontrado",
      });
    }

    res.json(productos[0]);
  } catch (error) {
    console.error("Error al consultar producto:", error.message);

    res.status(500).json({
      error: "No se pudo recuperar el producto",
    });
  }
});

export default router;
