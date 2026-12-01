
import { useEffect, useState } from "react";
import {
  ClipboardList,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import "./AdminOrders.css";

// Estados admitidos por nuestro backend.
const ESTADOS = [
  "pendiente",
  "en preparación",
  "enviado",
  "entregado",
  "cancelado",
];

// Mostrar importes con formato español.
function formatearPrecio(importe) {
  return Number(importe).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });
}

// Mostrar nombres de estado legibles.
function nombreEstado(estado) {
  const nombres = {
    pendiente: "Pendiente",
    "en preparación": "En preparación",
    enviado: "Enviado",
    entregado: "Entregado",
    cancelado: "Cancelado",
  };

  return nombres[estado] || estado;
}

// Consultar pedidos reales desde Express.
async function consultarPedidos(signal) {
  const respuesta = await fetch("/api/admin/pedidos", {
    credentials: "include",
    signal,
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.error || "No se pudieron consultar los pedidos."
    );
  }

  if (!Array.isArray(datos)) {
    throw new Error("El formato de los pedidos no es válido.");
  }

  return datos;
}

function AdminOrders() {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [pedidoExpandido, setPedidoExpandido] = useState(null);
  const [estadosSeleccionados, setEstadosSeleccionados] = useState({});
  const [guardandoId, setGuardandoId] = useState(null);

  // Cargamos los pedidos al entrar en esta sección.
  useEffect(() => {
    const controlador = new AbortController();

    async function cargarPedidos() {
      try {
        const datos = await consultarPedidos(controlador.signal);

        if (!controlador.signal.aborted) {
          setPedidos(datos);
        }
      } catch (errorCarga) {
        if (!controlador.signal.aborted) {
          setError(errorCarga.message);
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    cargarPedidos();

    return () => controlador.abort();
  }, []);

  // Botón para actualizar manualmente el listado.
  async function actualizarPedidos() {
    setCargando(true);
    setError("");
    setMensaje("");

    try {
      const datos = await consultarPedidos();

      setPedidos(datos);
      setEstadosSeleccionados({});
    } catch (errorCarga) {
      setError(errorCarga.message);
    } finally {
      setCargando(false);
    }
  }

  // Guardar un nuevo estado en MySQL.
  async function guardarEstado(pedido) {
    const nuevoEstado =
      estadosSeleccionados[pedido.id] ?? pedido.estado;

    if (nuevoEstado === pedido.estado) {
      return;
    }

    // Una cancelación devuelve las existencias al inventario.
    if (nuevoEstado === "cancelado") {
      const confirmado = window.confirm(
        `¿Quieres cancelar el pedido NG-${String(pedido.id).padStart(5, "0")}?\n\n` +
        "Se devolverán sus unidades al inventario."
      );

      if (!confirmado) {
        return;
      }
    }

    setGuardandoId(pedido.id);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/admin/pedidos/${pedido.id}/estado`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            estado: nuevoEstado,
          }),
        }
      );

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(
          datos?.error || "No se pudo actualizar el pedido."
        );
      }

      // Actualizamos la pantalla sin recargar la página.
      setPedidos((anteriores) =>
        anteriores.map((item) =>
          item.id === pedido.id
            ? { ...item, estado: nuevoEstado }
            : item
        )
      );

      setEstadosSeleccionados((anteriores) => {
        const nuevos = { ...anteriores };
        delete nuevos[pedido.id];
        return nuevos;
      });

      setMensaje(
        `Estado del pedido NG-${String(pedido.id).padStart(5, "0")} actualizado correctamente.`
      );
    } catch (errorActualizacion) {
      setError(errorActualizacion.message);
    } finally {
      setGuardandoId(null);
    }
  }

  return (
    <div className="admin-pedidos">
      {/* Cabecera */}
      <div className="admin-pedidos-cabecera">
        <div>
          <h3>
            <ClipboardList size={22} aria-hidden="true" />
            Gestión de pedidos
          </h3>

          <p>
            Consulta las compras realizadas y gestiona su estado.
          </p>
        </div>

        <button
          type="button"
          className="admin-pedidos-actualizar"
          onClick={actualizarPedidos}
          disabled={cargando || guardandoId !== null}
        >
          <RefreshCw size={17} aria-hidden="true" />
          Actualizar
        </button>
      </div>

      {/* Avisos */}
      {error && (
        <p className="admin-pedidos-error" role="alert">
          {error}
        </p>
      )}

      {mensaje && (
        <p className="admin-pedidos-exito" role="status">
          {mensaje}
        </p>
      )}

      {cargando ? (
        <p role="status">Cargando pedidos...</p>
      ) : pedidos.length === 0 && !error ? (
        <div className="admin-pedidos-vacio">
          <ShoppingBagIcon />
          <h3>Todavía no hay pedidos</h3>
          <p>
            Los pedidos que se realicen en Nexus Games
            aparecerán aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="admin-pedidos-lista">
          {pedidos.map((pedido) => {
            const expandido = pedidoExpandido === pedido.id;

            const estadoElegido =
              estadosSeleccionados[pedido.id] ??
              pedido.estado;

            const estaGuardando = guardandoId === pedido.id;
            const estaCancelado = pedido.estado === "cancelado";

            return (
              <article
                key={pedido.id}
                className="admin-pedido-tarjeta"
              >
                <div className="admin-pedido-resumen">
                  <div className="admin-pedido-principal">
                    <h4>
                      Pedido NG-{String(pedido.id).padStart(5, "0")}
                    </h4>

                    <p>{pedido.fecha}</p>

                    <p>
                      <strong>Cliente:</strong>{" "}
                      {pedido.cliente?.nombre}{" "}
                      {pedido.cliente?.apellidos}
                    </p>

                    <p className="admin-pedido-email">
                      {pedido.cliente?.email}
                    </p>
                  </div>

                  <div className="admin-pedido-importe">
                    <span>Total</span>
                    <strong>
                      {formatearPrecio(pedido.total)}
                    </strong>

                    <span className="admin-pedido-estado">
                      {nombreEstado(pedido.estado)}
                    </span>
                  </div>
                </div>

                {/* Gestión del estado */}
                <div className="admin-pedido-acciones">
                  <div className="admin-pedido-selector">
                    <label htmlFor={`estado-pedido-${pedido.id}`}>
                      Estado del pedido
                    </label>

                    <select
                      id={`estado-pedido-${pedido.id}`}
                      value={estadoElegido}
                      onChange={(evento) =>
                        setEstadosSeleccionados(
                          (anteriores) => ({
                            ...anteriores,
                            [pedido.id]: evento.target.value,
                          })
                        )
                      }
                      disabled={
                        estaCancelado || guardandoId !== null
                      }
                    >
                      {ESTADOS.map((estado) => (
                        <option key={estado} value={estado}>
                          {nombreEstado(estado)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    className="admin-pedido-guardar"
                    onClick={() => guardarEstado(pedido)}
                    disabled={
                      estaCancelado ||
                      guardandoId !== null ||
                      estadoElegido === pedido.estado
                    }
                  >
                    {estaGuardando
                      ? "Guardando..."
                      : "Guardar estado"}
                  </button>

                  <button
                    type="button"
                    className="admin-pedido-ver-detalles"
                    aria-expanded={expandido}
                    aria-controls={`detalle-pedido-${pedido.id}`}
                    onClick={() =>
                      setPedidoExpandido(
                        expandido ? null : pedido.id
                      )
                    }
                  >
                    {expandido ? (
                      <ChevronUp size={18} />
                    ) : (
                      <ChevronDown size={18} />
                    )}

                    {expandido
                      ? "Ocultar detalles"
                      : "Ver detalles"}
                  </button>
                </div>

                {/* Información completa del pedido */}
                {expandido && (
                  <div
                    id={`detalle-pedido-${pedido.id}`}
                    className="admin-pedido-detalles"
                  >
                    <h4>Productos del pedido</h4>

                    <ul className="admin-pedido-productos">
                      {pedido.productos.map((producto, indice) => (
                        <li key={`${producto.id}-${indice}`}>
                          <div>
                            <strong>{producto.nombre}</strong>

                            <span>
                              Cantidad: {producto.cantidad}
                            </span>
                          </div>

                          <span>
                            {formatearPrecio(
                              producto.precio * producto.cantidad
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="admin-pedido-totales">
                      <p>
                        Subtotal:{" "}
                        <strong>
                          {formatearPrecio(pedido.subtotal)}
                        </strong>
                      </p>

                      <p>
                        Gastos de envío:{" "}
                        <strong>
                          {formatearPrecio(pedido.gastosEnvio)}
                        </strong>
                      </p>

                      <p>
                        Total:{" "}
                        <strong>
                          {formatearPrecio(pedido.total)}
                        </strong>
                      </p>
                    </div>

                    <div className="admin-pedido-datos">
                      <div>
                        <h4>Datos de entrega</h4>

                        <p>
                          {pedido.cliente?.nombre}{" "}
                          {pedido.cliente?.apellidos}
                        </p>

                        <p>{pedido.cliente?.direccion}</p>

                        <p>
                          {pedido.cliente?.codigoPostal}{" "}
                          {pedido.cliente?.ciudad}
                        </p>

                        <p>{pedido.cliente?.provincia}</p>

                        {pedido.cliente?.telefono && (
                          <p>
                            Teléfono: {pedido.cliente.telefono}
                          </p>
                        )}
                      </div>

                      <div>
                        <h4>Información de compra</h4>

                        <p>
                          Envío: {pedido.tipoEnvio}
                        </p>

                        <p>
                          Pago: {pedido.metodoPago}
                        </p>

                        <p>
                          Correo: {pedido.cliente?.email}
                        </p>

                        <p>
                          Estado: {nombreEstado(pedido.estado)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Icono del estado vacío.
function ShoppingBagIcon() {
  return (
    <ClipboardList
      size={40}
      strokeWidth={1.5}
      aria-hidden="true"
    />
  );
}

export default AdminOrders;
