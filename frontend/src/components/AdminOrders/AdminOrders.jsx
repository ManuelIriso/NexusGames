/* Gestión administrativa de pedidos. Muestra por separado el estado de preparación y el de pago, y ofrece las acciones de adminPedidosRoutes.js. */

import { useEffect, useState } from "react";
import {
  ClipboardList,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Landmark,
  CreditCard,
} from "lucide-react";

import "./AdminOrders.css";

// Misma política que el backend; los estados finales no admiten cambios.
const TRANSICIONES = {
  pendiente: ["en preparación", "cancelado"],
  "en preparación": ["enviado", "cancelado"],
  enviado: ["entregado"],
  entregado: [],
  cancelado: [],
};

// Estados que requieren confirmar la transferencia.
const ESTADOS_TRAMITACION = [
  "en preparación",
  "enviado",
  "entregado",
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

// Mostrar el estado del pago.
function nombreEstadoPago(estadoPago) {
  const nombres = {
    pendiente: "Pendiente de pago",
    pagado: "Pagado",
    no_verificado: "No verificado",
  };

  return nombres[estadoPago] || "No verificado";
}

// Mostrar el método de pago.
function nombreMetodoPago(metodoPago) {
  const nombres = {
    tarjeta: "Tarjeta bancaria",
    transferencia: "Transferencia bancaria",
  };

  return nombres[metodoPago] || "No disponible";
}

// Consultar pedidos desde Express.
// GET /api/admin/pedidos obtiene el listado para la pantalla. La señal permite cancelar la carga asociada al efecto.
async function consultarPedidos(signal) {
  const respuesta = await fetch("/api/admin/pedidos", {
    credentials: "include",
    signal,
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.error || "No se pudieron consultar los pedidos.",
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

  const [estadosSeleccionados, setEstadosSeleccionados] =
    useState({});

  const [guardandoId, setGuardandoId] = useState(null);

  // NUEVO: controlamos la confirmación de transferencias.
  const [confirmandoPagoId, setConfirmandoPagoId] =
    useState(null);

  const operacionEnCurso =
    guardandoId !== null || confirmandoPagoId !== null;

  // ==============================================
  // CARGAR PEDIDOS
  // ==============================================

  useEffect(() => {
    const controlador = new AbortController();

    async function cargarPedidos() {
      try {
        const datos = await consultarPedidos(
          controlador.signal,
        );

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

  // ==============================================
  // ACTUALIZAR EL LISTADO
  // ==============================================

  async function actualizarPedidos() {
    if (operacionEnCurso) return;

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

  // ==============================================
  // GUARDAR EL ESTADO DE UN PEDIDO
  // ==============================================

  // Envía el estado seleccionado mediante PATCH al pedido. La transición y su efecto sobre inventario se resuelven en el backend.
  async function guardarEstado(pedido) {
    if (operacionEnCurso) return;

    const nuevoEstado =
      estadosSeleccionados[pedido.id] ?? pedido.estado;

    if (nuevoEstado === pedido.estado) {
      return;
    }

    if (!TRANSICIONES[pedido.estado]?.includes(nuevoEstado)) {
      setError("La transición seleccionada no está permitida.");
      return;
    }

    // Impedimos tramitar transferencias no confirmadas.
    if (
      pedido.metodoPago === "transferencia" &&
      pedido.estadoPago !== "pagado" &&
      ESTADOS_TRAMITACION.includes(nuevoEstado)
    ) {
      setError(
        "Debes confirmar la transferencia antes de tramitar el pedido.",
      );

      return;
    }

    // Solo cancelamos antes del envío; reponer existencias no reembolsa el pago.
    if (nuevoEstado === "cancelado") {
      const referencia =
        `NG-${String(pedido.id).padStart(5, "0")}`;

      const avisoPago =
        pedido.estadoPago === "pagado"
          ? "\n\nATENCIÓN: El pedido está pagado. " +
            "La cancelación no realiza un reembolso automático."
          : "";

      const confirmado = window.confirm(
        `¿Quieres cancelar el pedido ${referencia}?\n\n` +
          "Se devolverán sus unidades al inventario." +
          avisoPago,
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
        },
      );

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(
          datos?.error || "No se pudo actualizar el pedido.",
        );
      }

      // Actualizamos la pantalla sin recargar.
      setPedidos((anteriores) =>
        anteriores.map((item) =>
          item.id === pedido.id
            ? {
                ...item,
                estado: datos?.pedido?.estado ?? nuevoEstado,
              }
            : item,
        ),
      );

      setEstadosSeleccionados((anteriores) => {
        const nuevos = { ...anteriores };
        delete nuevos[pedido.id];
        return nuevos;
      });

      setMensaje(
        `Estado del pedido NG-${String(pedido.id).padStart(5, "0")} actualizado correctamente.`,
      );
    } catch (errorActualizacion) {
      setError(errorActualizacion.message);
    } finally {
      setGuardandoId(null);
    }
  }

  // ==============================================
  // CONFIRMAR TRANSFERENCIA BANCARIA
  // ==============================================

  // Solicita al backend marcar el pago de una transferencia; la pantalla incorpora el resultado al listado.
  async function confirmarTransferencia(pedido) {
    if (operacionEnCurso) return;

    if (
      pedido.metodoPago !== "transferencia" ||
      pedido.estadoPago !== "pendiente" ||
      pedido.estado === "cancelado"
    ) {
      return;
    }

    const referencia =
      `NG-${String(pedido.id).padStart(5, "0")}`;

    const confirmado = window.confirm(
      `¿Quieres confirmar la transferencia del pedido ${referencia}?\n\n` +
        `Importe: ${formatearPrecio(pedido.total)}\n\n` +
        "Esta operación es una simulación académica. " +
        "El pedido quedará marcado como pagado.",
    );

    if (!confirmado) return;

    setConfirmandoPagoId(pedido.id);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/admin/pedidos/${pedido.id}/confirmar-pago`,
        {
          method: "PATCH",
          credentials: "include",
        },
      );

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(
          datos?.error ||
            "No se pudo confirmar la transferencia.",
        );
      }

      if (datos?.pedido?.estadoPago !== "pagado") {
        throw new Error(
          "El servidor no ha confirmado el estado del pago.",
        );
      }

      // Actualizamos únicamente el estado del pago.
      setPedidos((anteriores) =>
        anteriores.map((item) =>
          item.id === pedido.id
            ? {
                ...item,
                estadoPago: datos.pedido.estadoPago,
              }
            : item,
        ),
      );

      setMensaje(
        `Transferencia del pedido ${referencia} confirmada correctamente.`,
      );
    } catch (errorPago) {
      setError(errorPago.message);
    } finally {
      setConfirmandoPagoId(null);
    }
  }

  // ==============================================
  // INTERFAZ
  // ==============================================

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
            Consulta las compras realizadas y gestiona
            el estado de los pedidos y sus pagos.
          </p>
        </div>

        <button
          type="button"
          className="admin-pedidos-actualizar"
          onClick={actualizarPedidos}
          disabled={cargando || operacionEnCurso}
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
            const expandido =
              pedidoExpandido === pedido.id;

            const estadoElegido =
              estadosSeleccionados[pedido.id] ??
              pedido.estado;

            const estaGuardando =
              guardandoId === pedido.id;

            const estaConfirmando =
              confirmandoPagoId === pedido.id;

            const estaCancelado =
              pedido.estado === "cancelado";

            const esTransferencia =
              pedido.metodoPago === "transferencia";

            const transferenciaSinConfirmar =
              esTransferencia &&
              pedido.estadoPago !== "pagado";

            // Conservamos el estado actual como referencia y solo ofrecemos
            // destinos válidos, respetando la confirmación de transferencias.
            const destinosPermitidos = (TRANSICIONES[pedido.estado] ?? [])
              .filter((estado) => !transferenciaSinConfirmar ||
                !ESTADOS_TRAMITACION.includes(estado));

            const puedeConfirmarPago =
              esTransferencia &&
              pedido.estadoPago === "pendiente" &&
              !estaCancelado;

            return (
              <article
                key={pedido.id}
                className="admin-pedido-tarjeta"
              >
                <div className="admin-pedido-resumen">
                  <div className="admin-pedido-principal">
                    <h4>
                      Pedido NG-
                      {String(pedido.id).padStart(5, "0")}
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

                {/* INFORMACIÓN DEL PAGO */}

                <div className="admin-pedido-pago">
                  <div className="admin-pedido-pago-metodo">
                    {esTransferencia ? (
                      <Landmark
                        size={25}
                        aria-hidden="true"
                      />
                    ) : (
                      <CreditCard
                        size={25}
                        aria-hidden="true"
                      />
                    )}

                    <div>
                      <span>Método de pago</span>

                      <strong>
                        {nombreMetodoPago(pedido.metodoPago)}
                      </strong>
                    </div>
                  </div>

                  <div className="admin-pedido-pago-situacion">
                    <span>Estado del pago</span>

                    <span
                      className={
                        `admin-pago-estado ` +
                        `admin-pago-estado--${
                          pedido.estadoPago || "no_verificado"
                        }`
                      }
                    >
                      {pedido.estadoPago === "pagado" && (
                        <CheckCircle2
                          size={16}
                          aria-hidden="true"
                        />
                      )}

                      {nombreEstadoPago(pedido.estadoPago)}
                    </span>
                  </div>

                  {puedeConfirmarPago && (
                    <button
                      type="button"
                      className="admin-pedido-confirmar-pago"
                      onClick={() =>
                        confirmarTransferencia(pedido)
                      }
                      disabled={operacionEnCurso}
                    >
                      <CheckCircle2
                        size={18}
                        aria-hidden="true"
                      />

                      {estaConfirmando
                        ? "Confirmando..."
                        : "Confirmar transferencia"}
                    </button>
                  )}
                </div>

                {/* AVISO DE TRANSFERENCIA PENDIENTE */}

                {transferenciaSinConfirmar &&
                  !estaCancelado && (
                    <p className="admin-pedido-aviso-pago">
                      Debes confirmar la transferencia antes
                      de preparar o enviar este pedido.
                    </p>
                  )}

                {/* GESTIÓN DEL ESTADO DEL PEDIDO */}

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
                          }),
                        )
                      }
                      disabled={
                        destinosPermitidos.length === 0 || operacionEnCurso
                      }
                    >
                      {[pedido.estado, ...destinosPermitidos].map((estado) => (
                        <option
                          key={estado}
                          value={estado}
                          disabled={
                            transferenciaSinConfirmar &&
                            ESTADOS_TRAMITACION.includes(estado) &&
                            estado !== pedido.estado
                          }
                        >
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
                      !destinosPermitidos.includes(estadoElegido) ||
                      operacionEnCurso ||
                      estadoElegido === pedido.estado ||
                      (
                        transferenciaSinConfirmar &&
                        ESTADOS_TRAMITACION.includes(estadoElegido)
                      )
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
                        expandido ? null : pedido.id,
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

                {/* INFORMACIÓN COMPLETA DEL PEDIDO */}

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
                              producto.precio * producto.cantidad,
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
                          Envío:{" "}
                          {pedido.tipoEnvio === "estandar"
                            ? "Estándar"
                            : pedido.tipoEnvio === "express"
                              ? "Exprés"
                              : pedido.tipoEnvio}
                        </p>

                        <p>
                          Método de pago:{" "}
                          {nombreMetodoPago(pedido.metodoPago)}
                        </p>

                        <p>
                          Estado del pago:{" "}
                          {nombreEstadoPago(pedido.estadoPago)}
                        </p>

                        <p>
                          Correo: {pedido.cliente?.email}
                        </p>

                        <p>
                          Estado del pedido:{" "}
                          {nombreEstado(pedido.estado)}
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
