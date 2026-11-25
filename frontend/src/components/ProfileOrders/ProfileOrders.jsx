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

// Formateamos los importes en euros.
function formatearPrecio(importe) {
  return Number(importe).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });
}

// Calculamos el total del pedido.
function calcularTotal(pedido) {
  const subtotal = pedido.productos.reduce(
    (total, producto) =>
      total + Number(producto.precio) * Number(producto.cantidad),
    0,
  );

  return subtotal + Number(pedido.envio);
}

function ProfileOrders({ pedidosRecientes = [] }) {
  const [pedidoAbierto, setPedidoAbierto] = useState(null);

  // Pedidos recuperados desde MySQL.
  const [pedidosGuardados, setPedidosGuardados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Consultamos los pedidos asociados a este navegador.
  useEffect(() => {
    const controlador = new AbortController();

    async function cargarPedidos() {
      try {
        const respuesta = await fetch("/api/pedidos/mios", {
          signal: controlador.signal,
        });

        if (!respuesta.ok) {
          throw new Error("No se pudo consultar el historial.");
        }

        const datos = await respuesta.json();

        if (!Array.isArray(datos)) {
          throw new Error("Respuesta del servidor no válida.");
        }

        setPedidosGuardados(datos);
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error al recuperar pedidos:", error);
          setError("No se pudo cargar el historial de pedidos.");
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

  // Combinamos los pedidos recientes y los recuperados de MySQL.
  // Evitamos mostrar dos veces un mismo pedido.
  const pedidosVisibles = [
    ...new Map(
      [...pedidosRecientes, ...pedidosGuardados].map((pedido) => [
        String(pedido.id),
        pedido,
      ]),
    ).values(),
  ];

  function alternarPedido(id) {
    setPedidoAbierto((anterior) => (anterior === id ? null : id));
  }

  return (
    <section className="perfil-pedidos">
      <h2>Mis pedidos</h2>

      <p className="perfil-pedidos-aviso">
        Historial de compras de demostración realizadas desde este navegador. No
        se ha efectuado ningún cobro real.
      </p>

      {cargando && <p role="status">Cargando pedidos...</p>}

      {error && <p role="alert">{error}</p>}

      {!cargando && pedidosVisibles.length === 0 && !error && (
        <p className="perfil-pedidos-aviso">
          Todavía no tienes pedidos registrados desde este navegador.
        </p>
      )}

      <div className="perfil-pedidos-lista">
        {pedidosVisibles.map((pedido) => (
          <article key={pedido.id} className="perfil-pedidos-tarjeta">
            {/* Cabecera del pedido */}
            <div className="perfil-pedidos-cabecera">
              <div>
                <h3>Pedido {pedido.id}</h3>
                <p>Fecha: {pedido.fecha}</p>
              </div>

              <span
                className={`perfil-pedidos-estado perfil-pedidos-estado--${
                  coloresEstado[pedido.estado] || "desconocido"
                }`}
              >
                {pedido.estado}
              </span>
            </div>

            {/* Resumen */}
            <div className="perfil-pedidos-resumen">
              <span>Total del pedido</span>
              <strong>{formatearPrecio(calcularTotal(pedido))}</strong>
            </div>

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

            {/* Conservamos la animación que ya funciona */}
            <AnimatePresence initial={false}>
              {pedidoAbierto === pedido.id && (
                <motion.div
                  key={`detalle-${pedido.id}`}
                  id={`detalle-${pedido.id}`}
                  className="perfil-pedidos-detalles"
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  transition={{
                    duration: 0.6,
                    ease: "easeInOut",
                  }}
                  style={{ overflow: "hidden" }}
                >
                  <h4>Productos del pedido</h4>

                  {pedido.productos.map((producto, indice) => (
                    <div
                      key={`${pedido.id}-${indice}`}
                      className="perfil-pedidos-producto"
                    >
                      <div>
                        <p>{producto.nombre}</p>
                        <small>Cantidad: {producto.cantidad}</small>
                      </div>

                      <span>
                        {formatearPrecio(
                          Number(producto.precio) * Number(producto.cantidad),
                        )}
                      </span>
                    </div>
                  ))}

                  <div className="perfil-pedidos-total">
                    <p>
                      <span>Gastos de envío</span>
                      <span>{formatearPrecio(pedido.envio)}</span>
                    </p>

                    <p>
                      <strong>Total</strong>
                      <strong>{formatearPrecio(calcularTotal(pedido))}</strong>
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </article>
        ))}
      </div>
    </section>
  );
}

export default ProfileOrders;
