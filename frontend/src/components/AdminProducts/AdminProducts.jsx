/* Edición de fichas, existencias y visibilidad. Usa los endpoints de adminProductosRoutes.js y consulta categorías para el formulario. */

import { useEffect, useState } from "react";
import "./AdminProducts.css";

const formularioVacio = {
  nombre: "",
  descripcion: "",
  precio: "",
  imagen: "",
  stock: "0",
  categoria_id: "",
  activo: true,
};

// Envía la cookie, interpreta el JSON y centraliza los errores HTTP para las operaciones de catálogo.
async function peticionAdmin(url, opciones = {}) {
  const respuesta = await fetch(url, {
    credentials: "same-origin",
    ...opciones,
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(datos?.error || "No se pudo completar la operación.");
  }

  return datos;
}

function AdminProducts({ modo = "productos" }) {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);

  const [formulario, setFormulario] = useState({
    ...formularioVacio,
  });

  const [idEditando, setIdEditando] = useState(null);
  const [valoresStock, setValoresStock] = useState({});

  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // ==================================================
  // RECUPERAR PRODUCTOS Y CATEGORÍAS
  // ==================================================

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarDatos() {
      try {
        const [listaProductos, listaCategorias] = await Promise.all([
          peticionAdmin("/api/admin/productos", {
            signal: controlador.signal,
          }),
          peticionAdmin("/api/admin/categorias", {
            signal: controlador.signal,
          }),
        ]);

        if (controlador.signal.aborted) return;

        setProductos(listaProductos);
        setCategorias(listaCategorias);

        setFormulario((anterior) => ({
          ...anterior,
          categoria_id: String(listaCategorias[0]?.id ?? ""),
        }));
      } catch (errorCarga) {
        if (!controlador.signal.aborted) {
          console.error(errorCarga);
          setError(errorCarga.message);
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    cargarDatos();

    return () => controlador.abort();
  }, []);

  async function actualizarListado() {
    const datos = await peticionAdmin("/api/admin/productos");

    setProductos(datos);
  }

  // ==================================================
  // FORMULARIO DE PRODUCTOS
  // ==================================================

  function cambiarCampo(evento) {
    const { name, value, type, checked } = evento.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function editarProducto(producto) {
    setIdEditando(producto.id);

    setFormulario({
      nombre: producto.nombre,
      descripcion: producto.descripcion || "",
      precio: String(producto.precio),
      imagen: producto.imagen,
      categoria_id: String(producto.categoria_id),
      activo: Boolean(producto.activo),
    });

    setMensaje("");
    setError("");
  }

  function cancelarEdicion() {
    setIdEditando(null);

    setFormulario({
      ...formularioVacio,
      categoria_id: String(categorias[0]?.id ?? ""),
    });

    setMensaje("");
    setError("");
  }

  // Envía el stock inicial solo en el POST. El PUT guarda la ficha sin llevar
  // una cantidad antigua de existencias. Tras guardar, actualiza el listado.
  async function guardarProducto(evento) {
    evento.preventDefault();

    if (ocupado) return;

    setOcupado(true);
    setError("");
    setMensaje("");

    const datos = {
      nombre: formulario.nombre,
      descripcion: formulario.descripcion,
      precio: Number(formulario.precio),
      imagen: formulario.imagen,
      categoria_id: Number(formulario.categoria_id),
      activo: formulario.activo,
    };

    try {
      if (idEditando !== null) {
        await peticionAdmin(`/api/admin/productos/${idEditando}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        });
      } else {
        await peticionAdmin("/api/admin/productos", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...datos, stock: Number(formulario.stock) }),
        });
      }

      await actualizarListado();

      setMensaje(
        idEditando !== null
          ? "Producto actualizado correctamente."
          : "Producto añadido correctamente.",
      );

      setIdEditando(null);

      setFormulario({
        ...formularioVacio,
        categoria_id: String(categorias[0]?.id ?? ""),
      });
    } catch (errorGuardado) {
      console.error(errorGuardado);
      setError(errorGuardado.message);
    } finally {
      setOcupado(false);
    }
  }

  // ==================================================
  // INVENTARIO: MODIFICAR STOCK
  // ==================================================

  // Envía la cantidad absoluta mediante PATCH a /api/admin/productos/:id/stock.
  async function guardarStock(producto) {
    if (ocupado) return;

    const stock = valoresStock[producto.id] ?? producto.stock;

    if (
      String(stock).trim() === "" ||
      !Number.isSafeInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      setError("Introduce un stock entero válido.");
      return;
    }

    setOcupado(true);
    setMensaje("");
    setError("");

    try {
      await peticionAdmin(`/api/admin/productos/${producto.id}/stock`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          stock: Number(stock),
        }),
      });

      await actualizarListado();

      setValoresStock((anterior) => {
        const nuevos = { ...anterior };
        delete nuevos[producto.id];
        return nuevos;
      });

      setMensaje(`Stock de ${producto.nombre} actualizado.`);
    } catch (errorStock) {
      console.error(errorStock);
      setError(errorStock.message);
    } finally {
      setOcupado(false);
    }
  }

  // ==================================================
  // ACTIVAR O DESACTIVAR PRODUCTOS
  // ==================================================

  // Envía el estado activo mediante PATCH a /api/admin/productos/:id/activo.
  async function cambiarDisponibilidad(producto) {
    if (ocupado) return;

    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      await peticionAdmin(`/api/admin/productos/${producto.id}/activo`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          activo: !producto.activo,
        }),
      });

      await actualizarListado();

      setMensaje(
        producto.activo
          ? "Producto desactivado correctamente."
          : "Producto activado correctamente.",
      );
    } catch (errorCambio) {
      console.error(errorCambio);
      setError(errorCambio.message);
    } finally {
      setOcupado(false);
    }
  }

  // ==================================================
  // INTERFAZ
  // ==================================================

  if (cargando) {
    return <p role="status">Cargando catálogo...</p>;
  }

  return (
    <div className="admin-productos">
      {error && (
        <p className="admin-productos-error" role="alert">
          {error}
        </p>
      )}

      {mensaje && (
        <p className="admin-productos-mensaje" role="status">
          {mensaje}
        </p>
      )}

      {/* ==========================================
          SECCIÓN INVENTARIO
          ========================================== */}

      {modo === "inventario" ? (
        <div className="admin-productos-lista">
          <h3>Existencias de productos</h3>

          <p>Las cantidades reales solo son visibles desde administración.</p>

          {productos.map((producto) => (
            <article key={producto.id} className="admin-productos-tarjeta">
              <div>
                <strong>{producto.nombre}</strong>

                <p>
                  {producto.activo ? "Producto activo" : "Producto desactivado"}
                </p>
              </div>

              <div className="admin-productos-stock">
                <label htmlFor={`stock-producto-${producto.id}`}>
                  Unidades
                </label>

                <input
                  id={`stock-producto-${producto.id}`}
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  value={valoresStock[producto.id] ?? producto.stock}
                  onChange={(evento) =>
                    setValoresStock((anterior) => ({
                      ...anterior,
                      [producto.id]: evento.target.value,
                    }))
                  }
                  disabled={ocupado}
                />

                <button
                  type="button"
                  onClick={() => guardarStock(producto)}
                  disabled={ocupado}
                >
                  Actualizar stock
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <>
          {/* ====================================
              FORMULARIO DE PRODUCTOS
              ==================================== */}

          <form
            className="admin-productos-formulario"
            onSubmit={guardarProducto}
          >
            <h3>
              {idEditando === null
                ? "Añadir producto"
                : `Modificar producto #${idEditando}`}
            </h3>

            <div className="admin-productos-campos">
              <label>
                Nombre
                <input
                  name="nombre"
                  value={formulario.nombre}
                  onChange={cambiarCampo}
                  maxLength={150}
                  required
                  disabled={ocupado}
                />
              </label>

              <label>
                Categoría
                <select
                  name="categoria_id"
                  value={formulario.categoria_id}
                  onChange={cambiarCampo}
                  required
                  disabled={ocupado}
                >
                  {categorias.map((categoria) => (
                    <option key={categoria.id} value={categoria.id}>
                      {categoria.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Precio (€)
                <input
                  name="precio"
                  type="number"
                  min="0.01"
                  max="99999.99"
                  step="0.01"
                  value={formulario.precio}
                  onChange={cambiarCampo}
                  required
                  disabled={ocupado}
                />
              </label>

              {idEditando === null && (
                <label>
                  Stock inicial
                  <input
                    name="stock"
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={formulario.stock}
                    onChange={cambiarCampo}
                    required
                    disabled={ocupado}
                  />
                </label>
              )}

              <label className="admin-productos-ancho">
                Ruta de la imagen
                <input
                  name="imagen"
                  value={formulario.imagen}
                  onChange={cambiarCampo}
                  placeholder="/productos/mi-juego.webp"
                  maxLength={255}
                  required
                  disabled={ocupado}
                />
              </label>

              <label className="admin-productos-ancho">
                Descripción
                <textarea
                  name="descripcion"
                  rows={4}
                  maxLength={2000}
                  value={formulario.descripcion}
                  onChange={cambiarCampo}
                  disabled={ocupado}
                />
              </label>
            </div>

            <label className="admin-productos-checkbox">
              <input
                type="checkbox"
                name="activo"
                checked={formulario.activo}
                onChange={cambiarCampo}
                disabled={ocupado}
              />
              Producto activo en la tienda
            </label>

            <div className="admin-productos-botones">
              <button
                type="submit"
                disabled={ocupado || categorias.length === 0}
              >
                {ocupado
                  ? "Guardando..."
                  : idEditando === null
                    ? "Añadir producto"
                    : "Guardar cambios"}
              </button>

              {idEditando !== null && (
                <button
                  type="button"
                  className="secundario"
                  onClick={cancelarEdicion}
                  disabled={ocupado}
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>

          {/* ====================================
              LISTADO DE PRODUCTOS
              ==================================== */}

          <div className="admin-productos-lista">
            <h3>Catálogo de productos</h3>

            {productos.map((producto) => (
              <article key={producto.id} className="admin-productos-tarjeta">
                <div className="admin-productos-datos">
                  <img src={producto.imagen} alt="" loading="lazy" />

                  <div>
                    <strong>{producto.nombre}</strong>

                    <p>{producto.categoria}</p>

                    <p>
                      {Number(producto.precio).toFixed(2)} €{" · "}
                      Stock: {producto.stock}
                    </p>

                    <p>{producto.activo ? "Activo" : "Desactivado"}</p>
                  </div>
                </div>

                <div className="admin-productos-botones">
                  <button
                    type="button"
                    onClick={() => editarProducto(producto)}
                    disabled={ocupado}
                  >
                    Editar
                  </button>

                  <button
                    type="button"
                    className="secundario"
                    onClick={() => cambiarDisponibilidad(producto)}
                    disabled={ocupado}
                  >
                    {producto.activo ? "Desactivar" : "Activar"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default AdminProducts;
