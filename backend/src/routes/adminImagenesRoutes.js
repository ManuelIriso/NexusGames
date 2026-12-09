/* API de la biblioteca de imágenes usada por AdminImages. Coordina archivos del proyecto y referencias de imagen en productos. */


import { Router } from "express";
import multer from "multer";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, stat, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const router = Router();

// Carpeta que ya utiliza Nexus Games para sus imágenes.
const DIRECTORIO_IMAGENES = fileURLToPath(
  new URL("../../../frontend/public/productos/", import.meta.url)
);

const EXTENSIONES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const NOMBRE_VALIDO = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;

// Recibimos una imagen de hasta 5 MB.
const recibirImagen = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter(req, archivo, callback) {
    if (!EXTENSIONES[archivo.mimetype]) {
      return callback(new Error("Formato de imagen no permitido."));
    }

    callback(null, true);
  },
}).single("imagen");

// ===============================================
// COMPROBAR LA FIRMA INICIAL DEL FORMATO DE IMAGEN
// ===============================================

// Comprueba bytes identificativos; no decodifica ni valida toda la imagen.
function imagenValida(buffer, tipo) {
  if (!Buffer.isBuffer(buffer)) return false;

  if (tipo === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (tipo === "image/png") {
    const firma = Buffer.from("89504e470d0a1a0a", "hex");

    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(firma)
    );
  }

  if (tipo === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

// ===============================================
// SEGURIDAD: SOLO ADMINISTRADORES
// ===============================================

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
    console.error("Error de autorización:", error);

    return res.status(500).json({
      error: "No se pudo verificar el acceso.",
    });
  }
});

// ===============================================
// GET /api/admin/imagenes
// Listar las imágenes disponibles
// ===============================================

// Lista los archivos disponibles para que React pueda presentar la biblioteca.
router.get("/", async (req, res) => {
  try {
    await mkdir(DIRECTORIO_IMAGENES, { recursive: true });

    const archivos = await readdir(DIRECTORIO_IMAGENES, {
      withFileTypes: true,
    });

    const imagenes = archivos
      .filter(
        (archivo) =>
          archivo.isFile() && NOMBRE_VALIDO.test(archivo.name)
      )
      .map((archivo) => ({
        nombre: archivo.name,
        ruta: `/productos/${archivo.name}`,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));

    return res.json(imagenes);
  } catch (error) {
    console.error("Error al consultar imágenes:", error);

    return res.status(500).json({
      error: "No se pudieron consultar las imágenes.",
    });
  }
});

// ===============================================
// POST /api/admin/imagenes/subir
// Subir una nueva imagen
// ===============================================

router.post(
  "/subir",
  (req, res, next) => {
    recibirImagen(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          error:
            error.code === "LIMIT_FILE_SIZE"
              ? "La imagen no puede superar los 5 MB."
              : "Archivo no válido. Utiliza JPG, PNG o WebP.",
        });
      }

      next();
    });
  },
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: "Selecciona una imagen.",
      });
    }

    if (!imagenValida(req.file.buffer, req.file.mimetype)) {
      return res.status(400).json({
        error: "El archivo no contiene una imagen válida.",
      });
    }

    try {
      await mkdir(DIRECTORIO_IMAGENES, {
        recursive: true,
      });

      const extension = EXTENSIONES[req.file.mimetype];

      // Nombre aleatorio para evitar sobrescribir imágenes.
      const nombre = `nexus-${randomUUID()}.${extension}`;

      await writeFile(
        path.join(DIRECTORIO_IMAGENES, nombre),
        req.file.buffer,
        { flag: "wx" }
      );

      return res.status(201).json({
        mensaje: "Imagen subida correctamente.",
        nombre,
        ruta: `/productos/${nombre}`,
      });
    } catch (error) {
      console.error("Error al subir imagen:", error);

      return res.status(500).json({
        error: "No se pudo guardar la imagen.",
      });
    }
  }
);

// ===============================================
// PATCH /api/admin/imagenes/productos/:id
// Asignar una imagen a un producto
// ===============================================

// Comprueba la imagen seleccionada y guarda su ruta en productos para que la ficha pueda mostrarla.
router.patch("/productos/:id", async (req, res) => {
  const id = Number(req.params.id);
  const imagen =
    typeof req.body?.imagen === "string"
      ? req.body.imagen.trim()
      : "";

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      error: "Identificador de producto no válido.",
    });
  }

  const coincidencia = /^\/productos\/([a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp))$/i.exec(
    imagen
  );

  if (
    !coincidencia ||
    coincidencia[1].includes("..")
  ) {
    return res.status(400).json({
      error: "La ruta de la imagen no es válida.",
    });
  }

  // Comprobamos que la imagen existe de verdad.
  try {
    const archivo = path.join(
      DIRECTORIO_IMAGENES,
      coincidencia[1]
    );

    const informacion = await stat(archivo);

    if (!informacion.isFile()) {
      return res.status(400).json({
        error: "La imagen seleccionada no existe.",
      });
    }
  } catch {
    return res.status(400).json({
      error: "La imagen seleccionada no existe.",
    });
  }

  try {
    const [resultado] = await pool.execute(
      `UPDATE productos
       SET imagen = ?
       WHERE id = ?`,
      [imagen, id]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({
        error: "El producto no existe.",
      });
    }

    return res.json({
      mensaje: "Imagen del producto actualizada correctamente.",
      producto: {
        id,
        imagen,
      },
    });
  } catch (error) {
    console.error("Error al asignar imagen:", error);

    return res.status(500).json({
      error: "No se pudo actualizar la imagen del producto.",
    });
  }
});


/* ===============================================
   DELETE /api/admin/imagenes/:nombre
   Eliminar una imagen de la biblioteca que no esté asignada.
   =============================================== */

// Comprueba si productos referencia la imagen antes de eliminar el archivo de la biblioteca.
router.delete("/:nombre", async (req, res) => {
  // Se admiten nombres de la biblioteca, no solo los generados al subir archivos.
  const nombre = req.params.nombre;

  // Permitimos imágenes de la biblioteca,
  // pero nunca rutas ni nombres peligrosos.
  const nombreValido =
    /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp)$/i;

  if (
    !nombreValido.test(nombre) ||
    nombre.includes("..")
  ) {
    return res.status(400).json({
      error: "El nombre de la imagen no es válido.",
    });
  }


  const rutaImagen = `/productos/${nombre}`;

  try {
    // Comprobamos si algún producto utiliza esta imagen.
    // Incluimos productos activos e inactivos.
    const [productos] = await pool.execute(
      `SELECT id, nombre
       FROM productos
       WHERE imagen = ?
       LIMIT 1`,
      [rutaImagen]
    );

    if (productos.length > 0) {
      return res.status(409).json({
        error:
          `La imagen está asignada al producto "${productos[0].nombre}". ` +
          "Asigna otra imagen a ese producto antes de eliminarla.",
      });
    }

    // Eliminamos físicamente el archivo.
    const rutaArchivo = path.join(
      DIRECTORIO_IMAGENES,
      nombre
    );

    await unlink(rutaArchivo);

    return res.json({
      mensaje: "Imagen eliminada correctamente.",
    });

  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({
        error: "La imagen ya no existe.",
      });
    }

    console.error("Error al eliminar imagen:", error);

    return res.status(500).json({
      error: "No se pudo eliminar la imagen.",
    });
  }
});


export default router;
