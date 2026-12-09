/* Historial de la cuenta. Carga los pedidos y sus líneas mediante pedidosRoutes.js y permite desplegar sus detalles. */

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import "./ProfileOrders.css";

// Estilos visuales de los estados.
const coloresEstado = {
  Pendiente: "pendiente",
  "En preparación": "preparacion",
  Enviado: "enviado",
  Entregado: "entregado",
  Cancelado: "cancelado",
  Demostración: "demo",
};

// Estados de pago.
const estadosPago = {
  pagado: "Pagado",
  pendiente: "Pendiente de pago",
  no_verificado: "No verificado",
};

// Métodos de pago.
const metodosPago = {
  tarjeta: "Tarjeta bancaria",
  transferencia: "Transferencia bancaria",
};

// Formateamos los importes en euros.
function formatearPrecio(importe) {
  return Number(importe).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });
}

// Calculamos el total con los importes de MySQL.
function calcularTotal(pedido) {
  const subtotal = pedido.productos.reduce(
    (total, producto) =>
      total +
      Number(producto.precio) *
        Number(producto.cantidad),
    0,
  );

  return subtotal + Number(pedido.envio);
}

function ProfileOrders() {
  // Controlamos qué pedido tiene los detalles abiertos.
  const [pedidoAbierto, setPedidoAbierto] = useState(null);

  // Pedidos recuperados desde MySQL.
  const [pedidosGuardados, setPedidosGuardados] = useState([]);

  // Estados de carga y error.
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // ==================================================
  // RECUPERAR LOS PEDIDOS DEL USUARIO AUTENTICADO
  // ==================================================

  // GET /api/pedidos/mios utiliza la cookie para limitar el historial al titular autenticado. La respuesta alimenta el listado.
  useEffect(() => {
    const controlador = new AbortController();

    async function cargarPedidos() {
      try {
        const respuesta = await fetch("/api/pedidos/mios", {
          credentials: "same-origin",
          signal: controlador.signal,
        });

        const datos = await respuesta.json().catch(() => null);

        if (!respuesta.ok) {
          throw new Error(
            datos?.error ||
              "No se pudo consultar el historial.",
          );
        }

        if (!Array.isArray(datos)) {
          throw new Error(
            "El servidor ha devuelto un historial no válido.",
          );
        }

        // Los pedidos proceden exclusivamente de MySQL.
        if (!controlador.signal.aborted) {
          setPedidosGuardados(datos);
        }
      } catch (errorCarga) {
        if (!controlador.signal.aborted) {
          console.error(
            "Error al recuperar pedidos:",
            errorCarga,
          );

          setError(
            "No se pudo cargar el historial de pedidos.",
          );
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

  // Abrimos o cerramos los detalles de un pedido.
  function alternarPedido(id) {
    setPedidoAbierto((anterior) =>
      anterior === id ? null : id,
    );
  }

  return (
    <section className="perfil-pedidos">
      <h2>Mis pedidos</h2>

      <p className="perfil-pedidos-aviso">
        Aquí puedes consultar el historial de compras
        asociadas a tu cuenta de Nexus Games. Las compras
        son simuladas y no se ha efectuado ningún cobro real.
      </p>

      {/* Estado de carga */}
      {cargando && (
        <p role="status">Cargando pedidos...</p>
      )}

      {/* Error del servidor */}
      {error && <p role="alert">{error}</p>}

      {/* Cuenta sin pedidos */}
      {!cargando &&
        !error &&
        pedidosGuardados.length === 0 && (
          <p className="perfil-pedidos-aviso">
            Todavía no tienes pedidos asociados a tu cuenta.
          </p>
        )}

      {/* ==========================================
          LISTADO DE PEDIDOS
          ========================================== */}

      {!cargando && !error && (
        <div className="perfil-pedidos-lista">
          {pedidosGuardados.map((pedido) => (
            <article
              key={pedido.id}
              className="perfil-pedidos-tarjeta"
            >
              {/* Cabecera del pedido */}
              <div className="perfil-pedidos-cabecera">
                <div>
                  <h3>Pedido {pedido.id}</h3>
                  <p>Fecha: {pedido.fecha}</p>
                </div>

                <span
                  className={
                    `perfil-pedidos-estado ` +
                    `perfil-pedidos-estado--${
                      coloresEstado[pedido.estado] ||
                      "desconocido"
                    }`
                  }
                >
                  {pedido.estado}
                </span>
              </div>

              {/* NUEVO: información del pago */}
              <div className="perfil-pedidos-pago">
                <div>
                  <span>Método de pago</span>

                  <strong>
                    {metodosPago[pedido.metodoPago] ||
                      "No disponible"}
                  </strong>
                </div>

                <div>
                  <span>Estado del pago</span>

                  <strong
                    className={
                      `perfil-pago-estado ` +
                      `perfil-pago-estado--${
                        pedido.estadoPago || "no_verificado"
                      }`
                    }
                  >
                    {estadosPago[pedido.estadoPago] ||
                      "No verificado"}
                  </strong>
                </div>
              </div>

              {/* Resumen económico */}
              <div className="perfil-pedidos-resumen">
                <span>Total del pedido</span>

                <strong>
                  {formatearPrecio(calcularTotal(pedido))}
                </strong>
              </div>

              {/* Botón para desplegar detalles */}
              <button
                type="button"
                className="perfil-pedidos-boton"
                onClick={() => alternarPedido(pedido.id)}
                aria-expanded={pedidoAbierto === pedido.id}
                aria-controls={`detalle-${pedido.id}`}
              >
                {pedidoAbierto === pedido.id
                  ? "Ocultar detalles"
                  : "Ver detalles"}
              </button>

              {/* ==================================
                  DETALLES ANIMADOS DEL PEDIDO
                  ================================== */}

              <AnimatePresence initial={false}>
                {pedidoAbierto === pedido.id && (
                  <motion.div
                    key={`detalle-${pedido.id}`}
                    id={`detalle-${pedido.id}`}
                    className="perfil-pedidos-detalles"
                    initial={{
                      opacity: 0,
                      height: 0,
                      y: -10,
                    }}
                    animate={{
                      opacity: 1,
                      height: "auto",
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                      height: 0,
                      y: -10,
                    }}
                    transition={{
                      duration: 0.6,
                      ease: "easeInOut",
                    }}
                    style={{ overflow: "hidden" }}
                  >
                    <h4>Productos del pedido</h4>

                    {/* Productos comprados */}
                    {pedido.productos.map(
                      (producto, indice) => (
                        <div
                          key={`${pedido.id}-${indice}`}
                          className="perfil-pedidos-producto"
                        >
                          <div>
                            <p>{producto.nombre}</p>

                            <small>
                              Cantidad: {producto.cantidad}
                            </small>
                          </div>

                          <span>
                            {formatearPrecio(
                              Number(producto.precio) *
                                Number(producto.cantidad),
                            )}
                          </span>
                        </div>
                      ),
                    )}

                    {/* Total del pedido */}
                    <div className="perfil-pedidos-total">
                      <p>
                        <span>Gastos de envío</span>

                        <span>
                          {formatearPrecio(pedido.envio)}
                        </span>
                      </p>

                      <p>
                        <strong>Total</strong>

                        <strong>
                          {formatearPrecio(
                            calcularTotal(pedido),
                          )}
                        </strong>
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default ProfileOrders;