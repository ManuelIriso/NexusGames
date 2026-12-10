/* CRUD de categorías para AdminCategories. Las comprobaciones de sesión y rol se realizan antes de consultar o cambiar el catálogo. */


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
       INNER JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.token_hash = ?
         AND s.expira_en > UTC_TIMESTAMP()
       LIMIT 1`,
      [tokenHash]
    );

    if (filas.length === 0) {
      return res.status(401).json({
        error: "Sesión no válida.",
      });
    }

    if (filas[0].rol !== "admin") {
      return res.status(403).json({
        error: "No tienes permisos de administrador.",
      });
    }

    next();
  } catch (error) {
    console.error("Error al verificar administrador:", error);

    return res.status(500).json({
      error: "No se pudo verificar el acceso.",
    });
  }
});

// ==========================================
// VALIDACIONES
// ==========================================

function idValido(id) {
  return Number.isSafeInteger(Number(id)) && Number(id) > 0;
}

function validarNombre(nombre) {
  if (
    typeof nombre !== "string" ||
    nombre.trim().length < 2 ||
    nombre.trim().length > 80
  ) {
    return null;
  }

  return nombre.trim();
}

// ==========================================
// GET /api/admin/categorias
// Listar categorías y número de productos
// ==========================================

// Listado único para AdminCategories y los selectores de AdminProducts.
// LEFT JOIN conserva las categorías vacías y COUNT(p.id) devuelve cero para ellas.
router.get("/", async (req, res) => {
  try {
    const [filas] = await pool.execute(
      `SELECT
         c.id,
         c.nombre,
         COUNT(p.id) AS totalProductos
       FROM categorias c
       LEFT JOIN productos p
         ON p.categoria_id = c.id
       GROUP BY c.id, c.nombre
       ORDER BY c.nombre ASC`
    );

    return res.json(
      filas.map((fila) => ({
        id: fila.id,
        nombre: fila.nombre,
        totalProductos: Number(fila.totalProductos),
      }))
    );
  } catch (error) {
    console.error("Error al consultar categorías:", error);

    return res.status(500).json({
      error: "No se pudieron consultar las categorías.",
    });
  }
});

// ==========================================
// POST /api/admin/categorias
// Crear categoría
// ==========================================

router.post("/", async (req, res) => {
  const nombre = validarNombre(req.body?.nombre);

  if (!nombre) {
    return res.status(400).json({
      error: "El nombre debe tener entre 2 y 80 caracteres.",
    });
  }

  try {
    const [existentes] = await pool.execute(
      `SELECT id FROM categorias
       WHERE LOWER(nombre) = LOWER(?)
       LIMIT 1`,
      [nombre]
    );

    if (existentes.length > 0) {
      return res.status(409).json({
        error: "Ya existe una categoría con ese nombre.",
      });
    }

    const [resultado] = await pool.execute(
      "INSERT INTO categorias (nombre) VALUES (?)",
      [nombre]
    );

    return res.status(201).json({
      mensaje: "Categoría creada correctamente.",
      categoria: {
        id: resultado.insertId,
        nombre,
        totalProductos: 0,
      },
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe una categoría con ese nombre.",
      });
    }

    console.error("Error al crear categoría:", error);

    return res.status(500).json({
      error: "No se pudo crear la categoría.",
    });
  }
});

// ==========================================
// PUT /api/admin/categorias/:id
// Modificar nombre
// ==========================================

router.put("/:id", async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(400).json({
      error: "Identificador no válido.",
    });
  }

  const id = Number(req.params.id);
  const nombre = validarNombre(req.body?.nombre);

  if (!nombre) {
    return res.status(400).json({
      error: "El nombre debe tener entre 2 y 80 caracteres.",
    });
  }

  try {
    const [existentes] = await pool.execute(
      `SELECT id FROM categorias WHERE id = ?`,
      [id]
    );

    if (existentes.length === 0) {
      return res.status(404).json({
        error: "La categoría no existe.",
      });
    }

    const [duplicadas] = await pool.execute(
      `SELECT id
       FROM categorias
       WHERE LOWER(nombre) = LOWER(?)
         AND id <> ?
       LIMIT 1`,
      [nombre, id]
    );

    if (duplicadas.length > 0) {
      return res.status(409).json({
        error: "Ya existe otra categoría con ese nombre.",
      });
    }

    await pool.execute(
      "UPDATE categorias SET nombre = ? WHERE id = ?",
      [nombre, id]
    );

    return res.json({
      mensaje: "Categoría actualizada correctamente.",
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe otra categoría con ese nombre.",
      });
    }

    console.error("Error al actualizar categoría:", error);

    return res.status(500).json({
      error: "No se pudo actualizar la categoría.",
    });
  }
});

// ==========================================
// DELETE /api/admin/categorias/:id
// Eliminar únicamente categorías vacías
// ==========================================

// Comprueba referencias en productos antes de intentar eliminar la categoría.
router.delete("/:id", async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(400).json({
      error: "Identificador no válido.",
    });
  }

  const id = Number(req.params.id);

  try {
    const [categorias] = await pool.execute(
      "SELECT id FROM categorias WHERE id = ?",
      [id]
    );

    if (categorias.length === 0) {
      return res.status(404).json({
        error: "La categoría no existe.",
      });
    }

    const [filas] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM productos
       WHERE categoria_id = ?`,
      [id]
    );

    if (Number(filas[0].total) > 0) {
      return res.status(409).json({
        error:
          "No puedes eliminar una categoría que contiene productos.",
      });
    }

    await pool.execute(
      "DELETE FROM categorias WHERE id = ?",
      [id]
    );

    return res.json({
      mensaje: "Categoría eliminada correctamente.",
    });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        error:
          "No puedes eliminar esta categoría porque tiene datos asociados.",
      });
    }

    console.error("Error al eliminar categoría:", error);

    return res.status(500).json({
      error: "No se pudo eliminar la categoría.",
    });
  }
});

export default router;
