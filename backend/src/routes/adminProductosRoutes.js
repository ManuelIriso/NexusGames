/* Administración de catálogo bajo /api/admin. AdminProducts consume el listado y envía cambios de ficha, stock o visibilidad. El middleware comprueba la sesión y el rol antes de atenderlos. */

import { Router } from "express";
import { createHash } from "node:crypto";
import pool from "../config/db.js";

const router = Router();

const COOKIE = "nexus_auth";

function crearError(mensaje, estado = 400) {
  const error = new Error(mensaje);
  error.estado = estado;
  return error;
}

function responderError(res, error) {
  if (!error.estado) {
    console.error("Error en administración:", error);
  }

  return res.status(error.estado || 500).json({
    error: error.estado ? error.message : "No se pudo completar la operación.",
  });
}

function validarId(valor) {
  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw crearError("Identificador no válido.");
  }

  return id;
}

function validarStock(valor) {
  if (
    (typeof valor !== "number" && typeof valor !== "string") ||
    String(valor).trim() === ""
  ) {
    throw crearError("Introduce una cantidad válida.");
  }

  const stock = Number(valor);

  if (!Number.isSafeInteger(stock) || stock < 0 || stock > 100000) {
    throw crearError("El stock debe ser un número entero entre 0 y 100000.");
  }

  return stock;
}

// Normaliza los campos de la ficha y aplica los límites en el servidor aunque
// se omita el formulario de React. El stock se valida en las rutas que lo escriben.
function validarProducto(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw crearError("Faltan los datos del producto.");
  }

  const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";

  const descripcion =
    typeof body.descripcion === "string" ? body.descripcion.trim() : "";

  const imagen = typeof body.imagen === "string" ? body.imagen.trim() : "";

  if (!nombre || nombre.length > 150) {
    throw crearError(
      "El nombre es obligatorio y no puede superar 150 caracteres.",
    );
  }

  if (descripcion.length > 2000) {
    throw crearError("La descripción es demasiado larga.");
  }

  // Solo permitimos rutas locales de imágenes de productos.
  if (
    imagen.length > 255 ||
    !/^\/productos\/[a-zA-Z0-9_./-]+\.(jpg|jpeg|png|webp)$/i.test(imagen) ||
    imagen.includes("..")
  ) {
    throw crearError("La imagen debe ser una ruta como /productos/juego.webp.");
  }

  const categoriaId = validarId(body.categoria_id);
  const precio = Number(body.precio);

  if (
    body.precio === "" ||
    body.precio == null ||
    !Number.isFinite(precio) ||
    precio <= 0 ||
    precio > 99999.99 ||
    Math.abs(precio * 100 - Math.round(precio * 100)) > 0.000001
  ) {
    throw crearError(
      "Introduce un precio válido con un máximo de dos decimales.",
    );
  }

  if (typeof body.activo !== "boolean") {
    throw crearError("El estado del producto no es válido.");
  }

  return {
    nombre,
    descripcion,
    imagen,
    categoriaId,
    precio: Number(precio.toFixed(2)),
    activo: body.activo,
  };
}

// Comprueba la referencia a categorias antes de grabar la ficha en productos.
async function comprobarCategoria(categoriaId) {
  const [categorias] = await pool.execute(
    "SELECT id FROM categorias WHERE id = ? LIMIT 1",
    [categoriaId],
  );

  if (categorias.length === 0) {
    throw crearError("La categoría seleccionada no existe.");
  }
}

// ==================================================
// SEGURIDAD: TODA ESTA API EXIGE ROL ADMIN
// ==================================================

router.use(async (req, res, next) => {
  const token = req.cookies?.[COOKIE];

  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(401).json({
      error: "Debes iniciar sesión.",
    });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");

  try {
    const [sesiones] = await pool.execute(
      `SELECT u.id, u.rol
       FROM sesiones_usuario s
       INNER JOIN usuarios u
         ON u.id = s.usuario_id
       WHERE s.token_hash = ?
         AND s.expira_en > UTC_TIMESTAMP()
       LIMIT 1`,
      [tokenHash],
    );

    if (sesiones.length === 0) {
      return res.status(401).json({
        error: "Tu sesión no es válida o ha caducado.",
      });
    }

    if (sesiones[0].rol !== "admin") {
      return res.status(403).json({
        error: "No tienes permisos de administrador.",
      });
    }

    next();
  } catch (error) {
    responderError(res, error);
  }
});

// ==================================================
// GET /api/admin/categorias
// ==================================================

router.get("/categorias", async (req, res) => {
  try {
    const [categorias] = await pool.execute(
      `SELECT id, nombre
       FROM categorias
       ORDER BY nombre`,
    );

    res.json(categorias);
  } catch (error) {
    responderError(res, error);
  }
});

// ==================================================
// GET /api/admin/productos
// Incluye activos e inactivos.
// ==================================================

router.get("/productos", async (req, res) => {
  try {
    const [productos] = await pool.execute(
      `SELECT
         p.id,
         p.nombre,
         p.descripcion,
         p.precio,
         p.stock,
         p.imagen,
         p.categoria_id,
         p.activo,
         c.nombre AS categoria
       FROM productos p
       INNER JOIN categorias c
         ON c.id = p.categoria_id
       ORDER BY p.id DESC`,
    );

    res.json(
      productos.map((producto) => ({
        ...producto,
        precio: Number(producto.precio),
        stock: Number(producto.stock),
        activo: Boolean(producto.activo),
      })),
    );
  } catch (error) {
    responderError(res, error);
  }
});

// ==================================================
// POST /api/admin/productos
// Añadir un nuevo producto con su stock inicial.
// ==================================================

router.post("/productos", async (req, res) => {
  try {
    const datos = validarProducto(req.body);
    const stock = validarStock(req.body.stock);

    await comprobarCategoria(datos.categoriaId);

    const [resultado] = await pool.execute(
      `INSERT INTO productos (
         nombre,
         descripcion,
         precio,
         imagen,
         stock,
         categoria_id,
         activo
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        datos.nombre,
        datos.descripcion,
        datos.precio,
        datos.imagen,
        stock,
        datos.categoriaId,
        datos.activo,
      ],
    );

    res.status(201).json({
      mensaje: "Producto añadido correctamente.",
      id: resultado.insertId,
    });
  } catch (error) {
    responderError(res, error);
  }
});

// ==================================================
// PUT /api/admin/productos/:id
// Modificar los datos de un producto.
// ==================================================

// Actualiza la ficha sin escribir existencias, aunque la petición incluya stock.
// Así se conserva cualquier descuento realizado mientras la ficha estaba abierta.
router.put("/productos/:id", async (req, res) => {
  try {
    const id = validarId(req.params.id);
    const datos = validarProducto(req.body);

    await comprobarCategoria(datos.categoriaId);

    const [resultado] = await pool.execute(
      `UPDATE productos
       SET nombre = ?,
           descripcion = ?,
           precio = ?,
           imagen = ?,
           categoria_id = ?,
           activo = ?
       WHERE id = ?`,
      [
        datos.nombre,
        datos.descripcion,
        datos.precio,
        datos.imagen,
        datos.categoriaId,
        datos.activo,
        id,
      ],
    );

    if (resultado.affectedRows === 0) {
      throw crearError("Producto no encontrado.", 404);
    }

    res.json({
      mensaje: "Producto actualizado correctamente.",
    });
  } catch (error) {
    responderError(res, error);
  }
});

// ==================================================
// PATCH /api/admin/productos/:id/stock
// Modificar solo las existencias.
// ==================================================

// Cambia únicamente el valor absoluto de existencias del producto identificado.
router.patch("/productos/:id/stock", async (req, res) => {
  try {
    const id = validarId(req.params.id);
    const stock = validarStock(req.body?.stock);

    const [resultado] = await pool.execute(
      `UPDATE productos
       SET stock = ?
       WHERE id = ?`,
      [stock, id],
    );

    if (resultado.affectedRows === 0) {
      throw crearError("Producto no encontrado.", 404);
    }

    res.json({
      mensaje: "Stock actualizado correctamente.",
      stock,
    });
  } catch (error) {
    responderError(res, error);
  }
});

// ==================================================
// PATCH /api/admin/productos/:id/activo
// Activar o desactivar un producto.
// ==================================================

// Cambia la visibilidad conservando la fila del producto y sus referencias.
router.patch("/productos/:id/activo", async (req, res) => {
  try {
    const id = validarId(req.params.id);
    const activo = req.body?.activo;

    if (typeof activo !== "boolean") {
      throw crearError("Estado del producto no válido.");
    }

    const [resultado] = await pool.execute(
      `UPDATE productos
       SET activo = ?
       WHERE id = ?`,
      [activo, id],
    );

    if (resultado.affectedRows === 0) {
      throw crearError("Producto no encontrado.", 404);
    }

    res.json({
      mensaje: activo
        ? "Producto activado correctamente."
        : "Producto desactivado correctamente.",
    });
  } catch (error) {
    responderError(res, error);
  }
});

export default router;
