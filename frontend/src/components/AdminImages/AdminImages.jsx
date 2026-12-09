/* Gestiona la biblioteca y la asignación de imágenes a productos. Consulta tanto adminImagenesRoutes.js como el listado administrativo de productos. */


import { useEffect, useRef, useState } from "react";
import {
  Image as ImageIcon,
  Upload,
  RefreshCw,
  CheckCircle,
  Trash2,
} from "lucide-react";

import "./AdminImages.css";

async function peticion(url, opciones = {}) {
  const respuesta = await fetch(url, {
    credentials: "same-origin",
    ...opciones,
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.error || "No se pudo completar la operación."
    );
  }

  return datos;
}

function AdminImages() {
  const [imagenes, setImagenes] = useState([]);
  const [productos, setProductos] = useState([]);

  const [archivo, setArchivo] = useState(null);
  const [imagenElegida, setImagenElegida] = useState("");
  const [productoId, setProductoId] = useState("");

  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const inputArchivo = useRef(null);

  // Consultar las imágenes y los productos.
  useEffect(() => {
    let activo = true;

    async function cargarDatos() {
      try {
        const [listaImagenes, listaProductos] = await Promise.all([
          peticion("/api/admin/imagenes"),
          peticion("/api/admin/productos"),
        ]);

        if (!activo) return;

        setImagenes(listaImagenes);
        setProductos(listaProductos);

        setImagenElegida("");
        setProductoId(String(listaProductos[0]?.id ?? ""));
      } catch (errorCarga) {
        if (activo) {
          setError(errorCarga.message);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    cargarDatos();

    return () => {
      activo = false;
    };
  }, []);

  async function actualizarListado() {
    setCargando(true);
    setError("");
    setMensaje("");

    try {
      const [listaImagenes, listaProductos] = await Promise.all([
        peticion("/api/admin/imagenes"),
        peticion("/api/admin/productos"),
      ]);

      setImagenes(listaImagenes);
      setProductos(listaProductos);

      if (!listaImagenes.some((img) => img.ruta === imagenElegida)) {
        setImagenElegida("");
      }
    } catch (errorCarga) {
      setError(errorCarga.message);
    } finally {
      setCargando(false);
    }
  }

  // Subir un archivo desde el ordenador.
  // POST /api/admin/imagenes/subir envía el archivo como formulario multipart. Tras el alta vuelve a cargar la biblioteca.
  async function subirImagen(evento) {
    evento.preventDefault();

    if (!archivo || ocupado) return;

    if (archivo.size > 5 * 1024 * 1024) {
      setError("La imagen no puede superar los 5 MB.");
      return;
    }

    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      const formulario = new FormData();
      formulario.append("imagen", archivo);

      // FormData genera su propio Content-Type.
      const resultado = await peticion(
        "/api/admin/imagenes/subir",
        {
          method: "POST",
          body: formulario,
        }
      );

      const listaImagenes = await peticion(
        "/api/admin/imagenes"
      );

      setImagenes(listaImagenes);
      setImagenElegida(resultado.ruta);
      setArchivo(null);

      if (inputArchivo.current) {
        inputArchivo.current.value = "";
      }

      setMensaje(
        "Imagen subida correctamente. Ya puedes asignarla a un producto."
      );
    } catch (errorSubida) {
      setError(errorSubida.message);
    } finally {
      setOcupado(false);
    }
  }

  // Guardar en MySQL la imagen elegida.
  // PATCH /api/admin/imagenes/productos/:id asocia la ruta seleccionada al producto. Después refresca el listado de productos.
  async function asignarImagen() {
    if (!productoId || !imagenElegida || ocupado) return;

    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      await peticion(
        `/api/admin/imagenes/productos/${productoId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            imagen: imagenElegida,
          }),
        }
      );

      const listaProductos = await peticion(
        "/api/admin/productos"
      );

      setProductos(listaProductos);

      setMensaje(
        "Imagen asignada correctamente. El producto ya tiene su nueva imagen."
      );
    } catch (errorAsignacion) {
      setError(errorAsignacion.message);
    } finally {
      setOcupado(false);
    }
  }
  

  // ==========================================
  // ELIMINAR UNA IMAGEN SUBIDA
  // ==========================================

  // DELETE envía el nombre de archivo codificado en la URL y recarga la biblioteca tras la baja.
  async function eliminarImagen(imagen) {
    if (ocupado) return;

    const confirmado = window.confirm(
      `¿Quieres eliminar definitivamente la imagen "${imagen.nombre}"?\n\n` +
      "Esta acción eliminará el archivo del proyecto."
    );

    if (!confirmado) return;

    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      // El backend comprueba que la imagen no
      // esté asignada a ningún producto.
      await peticion(
        `/api/admin/imagenes/${encodeURIComponent(imagen.nombre)}`,
        {
          method: "DELETE",
        }
      );

      // Actualizamos la galería.
      const listaImagenes = await peticion(
        "/api/admin/imagenes"
      );

      setImagenes(listaImagenes);

      setImagenElegida((actual) =>
        actual === imagen.ruta ? "" : actual
      );

      setMensaje("Imagen eliminada correctamente.");

    } catch (errorEliminacion) {
      setError(errorEliminacion.message);
    } finally {
      setOcupado(false);
    }
  }

  const imagenSeleccionada = imagenes.find(
    (imagen) => imagen.ruta === imagenElegida
  );

  const imagenEnUso = productos.some(
    (producto) => producto.imagen === imagenElegida
  );

  const productoSeleccionado = productos.find(
    (producto) => String(producto.id) === productoId
  );

  return (
    <div className="admin-imagenes">
      <div className="admin-imagenes-cabecera">
        <h3>
          <ImageIcon size={22} aria-hidden="true" />
          Biblioteca de imágenes
        </h3>

        <button
          type="button"
          className="admin-imagenes-actualizar"
          onClick={actualizarListado}
          disabled={cargando || ocupado}
        >
          <RefreshCw size={17} aria-hidden="true" />
          Actualizar
        </button>
      </div>

      {/* SUBIR IMÁGENES */}
      <form
        className="admin-imagenes-subida"
        onSubmit={subirImagen}
      >
        <h4>Subir una nueva imagen</h4>

        <p>
          Selecciona un archivo JPG, PNG o WebP
          de hasta 5 MB.
        </p>

        <div className="admin-imagenes-subida-fila">
          <input
            ref={inputArchivo}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Seleccionar imagen"
            onChange={(evento) =>
              setArchivo(evento.target.files?.[0] ?? null)
            }
            disabled={ocupado}
          />

          <button
            type="submit"
            className="admin-imagenes-boton"
            disabled={!archivo || ocupado}
          >
            <Upload size={18} aria-hidden="true" />
            {ocupado ? "Procesando..." : "Subir imagen"}
          </button>
        </div>
      </form>

      {error && (
        <p className="admin-imagenes-error" role="alert">
          {error}
        </p>
      )}

      {mensaje && (
        <p className="admin-imagenes-exito" role="status">
          <CheckCircle size={18} aria-hidden="true" />
          {mensaje}
        </p>
      )}

      {cargando ? (
        <p role="status">Cargando imágenes...</p>
      ) : (
        <>
          
{/* ==========================================
    GALERÍA DE IMÁGENES
    ========================================== */}

<div className="admin-imagenes-galeria-seccion">
  <h4>
    Imágenes disponibles ({imagenes.length})
  </h4>

  {imagenes.length === 0 ? (
    <p>
      Todavía no hay imágenes disponibles.
    </p>
  ) : (
    <div className="admin-imagenes-galeria">
      {imagenes.map((imagen) => (
        <button
          key={imagen.ruta}
          type="button"
          className={`admin-imagenes-tarjeta ${
            imagenElegida === imagen.ruta
              ? "seleccionada"
              : ""
          }`}
          onClick={() => setImagenElegida(imagen.ruta)}
          aria-pressed={imagenElegida === imagen.ruta}
          disabled={ocupado}
        >
          <img
            src={imagen.ruta}
            alt={imagen.nombre}
            loading="lazy"
          />

          <span>{imagen.nombre}</span>
        </button>
      ))}
    </div>
  )}

  {/* Acciones de la imagen seleccionada */}
  {imagenSeleccionada && (
    <div className="admin-imagenes-seleccion">
      <p>
        Imagen seleccionada:{" "}
        <strong>{imagenSeleccionada.nombre}</strong>
      </p>

      <button
        type="button"
        className="admin-imagenes-eliminar"
        onClick={() =>
          eliminarImagen(imagenSeleccionada)
        }
        disabled={ocupado || imagenEnUso}
      >
        <Trash2 size={18} aria-hidden="true" />
        Eliminar imagen seleccionada
      </button>

      {imagenEnUso && (
        <small>
          Esta imagen está asignada a uno o más
          productos. Debes cambiarla antes
          de poder eliminarla.
        </small>
      )}
    </div>
  )}
</div>


  

          {/* ASIGNAR IMAGEN AL PRODUCTO */}
          <div className="admin-imagenes-asignacion">
            <h4>Asignar imagen a un producto</h4>

            <label htmlFor="admin-imagenes-producto">
              Selecciona el producto
            </label>

            <select
              id="admin-imagenes-producto"
              value={productoId}
              onChange={(evento) =>
                setProductoId(evento.target.value)
              }
              disabled={ocupado}
            >
              {productos.map((producto) => (
                <option
                  key={producto.id}
                  value={producto.id}
                >
                  {producto.nombre}
                </option>
              ))}
            </select>

            {productoSeleccionado && (
              <div className="admin-imagenes-comparacion">
                <div>
                  <h5>Imagen actual</h5>

                  <img
                    src={productoSeleccionado.imagen}
                    alt={`Imagen actual de ${productoSeleccionado.nombre}`}
                  />
                </div>

                <div>
                  <h5>Imagen seleccionada</h5>

                  {imagenElegida ? (
                    <img
                      src={imagenElegida}
                      alt="Nueva imagen seleccionada"
                    />
                  ) : (
                    <p>Selecciona una imagen.</p>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              className="admin-imagenes-boton"
              onClick={asignarImagen}
              disabled={
                ocupado ||
                !productoId ||
                !imagenElegida ||
                productoSeleccionado?.imagen === imagenElegida
              }
            >
              <CheckCircle size={18} aria-hidden="true" />
              Guardar imagen del producto
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default AdminImages;
