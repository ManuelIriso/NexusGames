/* Gestión de categorías. El listado y el formulario usan /api/admin/categorias para presentar y editar referencias del catálogo. */


import { useEffect, useState } from "react";
import {
  Tags,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  RefreshCw,
} from "lucide-react";

import "./AdminCategories.css";

// Consultar las categorías de MySQL.
async function obtenerCategorias() {
  const respuesta = await fetch("/api/admin/categorias", {
    credentials: "include",
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.error || "No se pudieron consultar las categorías."
    );
  }

  if (!Array.isArray(datos)) {
    throw new Error("La respuesta de categorías no es válida.");
  }

  return datos;
}

function AdminCategories() {
  const [categorias, setCategorias] = useState([]);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [editandoId, setEditandoId] = useState(null);
  const [nombreEdicion, setNombreEdicion] = useState("");

  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Carga inicial al abrir la sección.
  useEffect(() => {
    let activo = true;

    async function cargar() {
      try {
        const datos = await obtenerCategorias();

        if (activo) {
          setCategorias(datos);
        }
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

    cargar();

    return () => {
      activo = false;
    };
  }, []);

  // Actualizar los datos sin recargar la tienda.
  async function actualizarCategorias() {
    setCargando(true);
    setError("");

    try {
      const datos = await obtenerCategorias();
      setCategorias(datos);
    } catch (errorCarga) {
      setError(errorCarga.message);
    } finally {
      setCargando(false);
    }
  }

  // Enviar modificaciones al backend.
  // Envía JSON con la sesión y convierte el resultado HTTP en datos para el formulario o un error.
  async function realizarPeticion(url, metodo, datos) {
    const respuesta = await fetch(url, {
      method: metodo,
      credentials: "include",
      headers: datos
        ? { "Content-Type": "application/json" }
        : undefined,
      body: datos ? JSON.stringify(datos) : undefined,
    });

    const resultado = await respuesta.json().catch(() => null);

    if (!respuesta.ok) {
      throw new Error(
        resultado?.error || "No se pudo completar la operación."
      );
    }

    return resultado;
  }

  // Crear una categoría nueva.
  // POST agrega la categoría y después solicita el listado actualizado.
  async function crearCategoria(evento) {
    evento.preventDefault();

    if (nombreNuevo.trim().length < 2) {
      setError("Introduce un nombre de al menos 2 caracteres.");
      return;
    }

    setProcesando(true);
    setError("");
    setMensaje("");

    try {
      await realizarPeticion(
        "/api/admin/categorias",
        "POST",
        { nombre: nombreNuevo.trim() }
      );

      setNombreNuevo("");
      const datos = await obtenerCategorias();
      setCategorias(datos);
      setMensaje("Categoría creada correctamente.");
    } catch (errorCreacion) {
      setError(errorCreacion.message);
    } finally {
      setProcesando(false);
    }
  }

  // Iniciar la edición de una categoría.
  function iniciarEdicion(categoria) {
    setEditandoId(categoria.id);
    setNombreEdicion(categoria.nombre);
    setError("");
    setMensaje("");
  }

  // Guardar un cambio de nombre.
  // PUT envía el nuevo nombre para el identificador editado.
  async function guardarEdicion(id) {
    if (nombreEdicion.trim().length < 2) {
      setError("Introduce un nombre de al menos 2 caracteres.");
      return;
    }

    setProcesando(true);
    setError("");
    setMensaje("");

    try {
      await realizarPeticion(
        `/api/admin/categorias/${id}`,
        "PUT",
        { nombre: nombreEdicion.trim() }
      );

      setEditandoId(null);
      setNombreEdicion("");

      const datos = await obtenerCategorias();
      setCategorias(datos);

      setMensaje("Categoría actualizada correctamente.");
    } catch (errorEdicion) {
      setError(errorEdicion.message);
    } finally {
      setProcesando(false);
    }
  }

  // Eliminar categorías que no tengan productos.
  // DELETE solicita la baja; la API comprueba si existen productos asociados.
  async function eliminarCategoria(categoria) {
    if (Number(categoria.totalProductos) > 0) {
      return;
    }

    const confirmado = window.confirm(
      `¿Quieres eliminar la categoría "${categoria.nombre}"?`
    );

    if (!confirmado) return;

    setProcesando(true);
    setError("");
    setMensaje("");

    try {
      await realizarPeticion(
        `/api/admin/categorias/${categoria.id}`,
        "DELETE"
      );

      const datos = await obtenerCategorias();
      setCategorias(datos);

      setMensaje("Categoría eliminada correctamente.");
    } catch (errorEliminacion) {
      setError(errorEliminacion.message);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className="admin-categorias">
      <div className="admin-categorias-cabecera">
        <h3>
          <Tags size={22} aria-hidden="true" />
          Gestión de categorías
        </h3>

        <button
          type="button"
          className="admin-categorias-actualizar"
          onClick={actualizarCategorias}
          disabled={cargando || procesando}
        >
          <RefreshCw size={17} aria-hidden="true" />
          Actualizar
        </button>
      </div>

      <form
        className="admin-categorias-formulario"
        onSubmit={crearCategoria}
      >
        <label htmlFor="nueva-categoria">
          Nueva categoría
        </label>

        <div className="admin-categorias-formulario-fila">
          <input
            id="nueva-categoria"
            type="text"
            value={nombreNuevo}
            onChange={(evento) =>
              setNombreNuevo(evento.target.value)
            }
            placeholder="Nombre de la categoría"
            minLength={2}
            maxLength={80}
            required
            disabled={procesando}
          />

          <button
            type="submit"
            className="admin-categorias-crear"
            disabled={procesando || cargando}
          >
            <Plus size={18} aria-hidden="true" />
            Añadir categoría
          </button>
        </div>
      </form>

      {error && (
        <p className="admin-categorias-error" role="alert">
          {error}
        </p>
      )}

      {mensaje && (
        <p className="admin-categorias-exito" role="status">
          {mensaje}
        </p>
      )}

      {cargando ? (
        <p role="status">Cargando categorías...</p>
      ) : categorias.length === 0 ? (
        <p>Todavía no hay categorías registradas.</p>
      ) : (
        <div className="admin-categorias-lista">
          {categorias.map((categoria) => {
            const editando = editandoId === categoria.id;
            const tieneProductos =
              Number(categoria.totalProductos) > 0;

            return (
              <div
                key={categoria.id}
                className="admin-categoria-fila"
              >
                <div className="admin-categoria-informacion">
                  {editando ? (
                    <input
                      type="text"
                      aria-label={`Nuevo nombre de ${categoria.nombre}`}
                      value={nombreEdicion}
                      onChange={(evento) =>
                        setNombreEdicion(evento.target.value)
                      }
                      onKeyDown={(evento) => {
                        if (evento.key === "Enter") {
                          guardarEdicion(categoria.id);
                        }

                        if (evento.key === "Escape") {
                          setEditandoId(null);
                        }
                      }}
                      minLength={2}
                      maxLength={80}
                      disabled={procesando}
                    />
                  ) : (
                    <strong>{categoria.nombre}</strong>
                  )}

                  <span>
                    {Number(categoria.totalProductos)}{" "}
                    {Number(categoria.totalProductos) === 1
                      ? "producto asociado"
                      : "productos asociados"}
                  </span>
                </div>

                <div className="admin-categoria-acciones">
                  {editando ? (
                    <>
                      <button
                        type="button"
                        className="admin-categoria-guardar"
                        onClick={() =>
                          guardarEdicion(categoria.id)
                        }
                        disabled={procesando}
                        aria-label={`Guardar cambios en ${categoria.nombre}`}
                      >
                        <Check size={18} />
                        Guardar
                      </button>

                      <button
                        type="button"
                        className="admin-categoria-secundario"
                        onClick={() => setEditandoId(null)}
                        disabled={procesando}
                      >
                        <X size={18} />
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="admin-categoria-secundario"
                        onClick={() => iniciarEdicion(categoria)}
                        disabled={procesando}
                      >
                        <Pencil size={17} />
                        Editar
                      </button>

                      <button
                        type="button"
                        className="admin-categoria-eliminar"
                        onClick={() =>
                          eliminarCategoria(categoria)
                        }
                        disabled={procesando || tieneProductos}
                        title={
                          tieneProductos
                            ? "No puedes eliminar una categoría con productos."
                            : "Eliminar categoría"
                        }
                      >
                        <Trash2 size={17} />
                        Eliminar
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="admin-categorias-nota">
        Las categorías que contienen productos pueden editarse,
        pero no eliminarse hasta que sus productos se reasignen
        o se eliminen.
      </p>
    </div>
  );
}

export default AdminCategories;
