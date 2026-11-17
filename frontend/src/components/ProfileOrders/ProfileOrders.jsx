import { useState } from "react";
import "./ProfileOrders.css";
// Componentes para animar los detalles de los pedidos.
import { AnimatePresence, motion } from "motion/react";
// Asociamos cada estado del pedido con su estilo visual.
const coloresEstado = {
  Pendiente: "pendiente",
  "En preparación": "preparacion",
  Enviado: "enviado",
  Entregado: "entregado",
  Cancelado: "cancelado",
  Demostración: "demo",
};

// Pedidos ficticios para las pruebas del frontend.
// Más adelante los obtendremos desde el backend.
const pedidosDemo = [
  {
    id: "NG-1002",
    fecha: "06/11/2026",
    estado: "En preparación",
    envio: 8.95,
    productos: [
      { nombre: "Bolsa para dados", precio: 12.95, cantidad: 1 },
      { nombre: "Taza gamer", precio: 9.95, cantidad: 1 },
    ],
  },
  {
    id: "NG-1001",
    fecha: "28/10/2026",
    estado: "Entregado",
    envio: 4.95,
    productos: [
      { nombre: "Carcassonne", precio: 29.95, cantidad: 1 },
      { nombre: "Dixit", precio: 32.95, cantidad: 1 },
    ],
  },
];

// Formatea números como importes en euros.
function formatearPrecio(importe) {
  return importe.toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });
}

// Calcula el importe de los productos más el envío.
function calcularTotal(pedido) {
  const subtotal = pedido.productos.reduce(
    (total, producto) => total + producto.precio * producto.cantidad,
    0,
  );

  return subtotal + pedido.envio;
}

function ProfileOrders({ pedidosRecientes = [] }) {
  // Guardamos el identificador del pedido desplegado.
  // Si su valor es null, todos los pedidos están cerrados.
  const [pedidoAbierto, setPedidoAbierto] = useState(null);

  // Combinamos los nuevos pedidos simulados con los ejemplos
  // que ya teníamos creados para la demostración.
  const pedidosVisibles = [...pedidosRecientes, ...pedidosDemo];

  // Abre el pedido seleccionado o lo cierra si ya estaba abierto.
  function alternarPedido(id) {
    setPedidoAbierto((anterior) => (anterior === id ? null : id));
  }

  return (
    <section className="perfil-pedidos">
      <h2>Mis pedidos</h2>

      {/* Aclaramos que todavía no existen pedidos reales */}
      <p className="perfil-pedidos-aviso">
        Estos pedidos son ejemplos de demostración. El historial real estará
        disponible cuando implementemos el backend.
      </p>

      {/* Generamos una tarjeta para cada pedido */}
      <div className="perfil-pedidos-lista">
        {pedidosVisibles.map((pedido) => (
          <article key={pedido.id} className="perfil-pedidos-tarjeta">
            {/* Información principal del pedido */}
            <div className="perfil-pedidos-cabecera">
              <div>
                <h3>Pedido {pedido.id}</h3>
                <p>Fecha: {pedido.fecha}</p>
              </div>

              {/* Aplicamos el color correspondiente al estado del pedido */}
              <span
                className={`perfil-pedidos-estado perfil-pedidos-estado--${
                  coloresEstado[pedido.estado] || "desconocido"
                }`}
              >
                {pedido.estado}
              </span>
            </div>

            {/* Resumen del pedido */}
            <div className="perfil-pedidos-resumen">
              <span>Total del pedido</span>
              <strong>{formatearPrecio(calcularTotal(pedido))}</strong>
            </div>

            {/* Botón que despliega u oculta los detalles */}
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

            {/* Animamos la apertura y el cierre de los detalles */}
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

                  {/* Listado de productos comprados */}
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
                        {formatearPrecio(producto.precio * producto.cantidad)}
                      </span>
                    </div>
                  ))}

                  {/* Desglose de gastos de envío y total */}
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
