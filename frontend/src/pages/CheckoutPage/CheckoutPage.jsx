import { Link } from "react-router";
import "./CheckoutPage.css";
import { agruparProductos } from "../../utils/carritoUtils";
import CheckoutForm from "../../components/CheckoutForm/CheckoutForm";
import { useState } from "react";
import CheckoutAccess from "../../components/CheckoutAccess/CheckoutAccess";

// Componente que permite seleccionar el método de envío.
import ShippingOptions from "../../components/ShippingOptions/ShippingOptions";

// Componente encargado de seleccionar el método de pago.
import PaymentOptions from "../../components/PaymentOptions/PaymentOptions";

// Componente que muestra la confirmación de la compra simulada.
import OrderConfirmation from "../../components/OrderConfirmation/OrderConfirmation";

// Componentes para animar el cambio entre checkout y confirmación.
import { AnimatePresence, motion } from "motion/react";

function CheckoutPage({ carrito, onPedidoConfirmado, onVaciarCarrito }) {
  const [invitadoSeleccionado, setInvitadoSeleccionado] = useState(false);

  // Estado que almacena el método de envío elegido.
  // Por defecto seleccionamos el envío estándar.
  const [tipoEnvio, setTipoEnvio] = useState("estandar");

  // Almacenamos el método de pago seleccionado.
  // Por defecto utilizamos la tarjeta bancaria.
  const [metodoPago, setMetodoPago] = useState("tarjeta");

  // Guardamos los datos del cliente una vez comprobados.
  // null significa que todavía no han sido validados.
  const [datosClienteConfirmados, setDatosClienteConfirmados] = useState(null);

  // Almacenamos el pedido de demostración cuando el cliente
  // confirma la compra. Inicialmente no existe ningún pedido.
  const [pedidoDemo, setPedidoDemo] = useState(null);

  // Calcular el subtotal de los productos
  const subtotal = carrito.reduce(
    (acumulado, producto) => acumulado + Number(producto.precio),
    0,
  );

  // Calculamos los gastos según el método seleccionado.
  // Si es estándar cuesta 4,95 €; si es exprés, 8,95 €.
  const costeEnvio = tipoEnvio === "estandar" ? 4.95 : 8.95;

  // Calculamos el importe final sumando productos y envío.
  const totalPedido = subtotal + costeEnvio;

  const formatearPrecio = (precio) =>
    Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });

  const carritoAgrupado = agruparProductos(carrito);

  // Construimos un pedido de demostración con todos los datos
  // que el comprador ha seleccionado durante el checkout.
  function confirmarPedidoDemo() {
    // No permitimos continuar si el carrito está vacío
    // o si todavía no se han validado los datos del cliente.
    if (carrito.length === 0 || !datosClienteConfirmados) {
      return;
    }

    // Creamos una copia independiente de los datos del pedido.
    const nuevoPedido = {
      cliente: { ...datosClienteConfirmados },

      productos: carritoAgrupado.map((producto) => ({
        id: producto.id,
        nombre: producto.nombre,
        imagen: producto.imagen,
        precio: Number(producto.precio),
        cantidad: producto.cantidad,
      })),

      tipoEnvio: tipoEnvio,
      metodoPago: metodoPago,
      subtotal: subtotal,
      costeEnvio: costeEnvio,
      total: totalPedido,
    };

    // Guardamos el pedido únicamente en el estado de React.
    setPedidoDemo(nuevoPedido);

    // Comunicamos la compra simulada al componente App.
    onPedidoConfirmado(nuevoPedido);

    // Vaciamos el carrito después de registrar el pedido.
    onVaciarCarrito();
  }

  return (
    <section className="pagina-checkout">
      {/* Animamos el cambio entre el formulario y la confirmación */}
      <AnimatePresence
        mode="wait"
        initial={false}
        onExitComplete={() => window.scrollTo(0, 0)}
      >
        <motion.div
          key={pedidoDemo ? "confirmacion" : "checkout"}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{
            duration: 0.6,
            ease: "easeInOut",
          }}
        >
          {/* Adaptamos el título según estemos comprando o confirmando */}
          <h1>
            {pedidoDemo ? "Resumen de la compra simulada" : "Finalizar compra"}
          </h1>
          {pedidoDemo ? (
            <OrderConfirmation pedido={pedidoDemo} />
          ) : carrito.length === 0 ? (
            <div className="checkout-contenido">
              <p>Tu carrito está vacío.</p>

              <Link to="/" className="checkout-volver">
                Volver a la tienda
              </Link>
            </div>
          ) : (
            <div className="checkout-contenido">
              <CheckoutAccess
                invitadoSeleccionado={invitadoSeleccionado}
                onContinuarInvitado={() => setInvitadoSeleccionado(true)}
              />
              <div
                className={
                  invitadoSeleccionado
                    ? "checkout-columnas checkout-columnas--dos"
                    : "checkout-columnas"
                }
              >
                {/* Animamos la aparición del formulario de compra como invitado */}
                <AnimatePresence initial={false}>
                  {invitadoSeleccionado && (
                    <motion.div
                      key="formulario-invitado"
                      className="checkout-columna-formulario"
                      initial={{
                        opacity: 0,
                        height: 0,
                        y: -12,
                      }}
                      animate={{
                        opacity: 1,
                        height: "auto",
                        y: 0,
                      }}
                      exit={{
                        opacity: 0,
                        height: 0,
                        y: -12,
                      }}
                      transition={{
                        duration: 1.1,
                        ease: "easeInOut",
                      }}
                      style={{ overflow: "hidden" }}
                    >
                      {/* El formulario comunica los datos validados
                  a CheckoutPage mediante esta función. */}
                      <CheckoutForm
                        onDatosValidados={setDatosClienteConfirmados}
                      />

                      {/* Mostramos la confirmación cuando recibimos los datos. */}
                      {datosClienteConfirmados && (
                        <p className="checkout-datos-confirmados" role="status">
                          Los datos del cliente se han comprobado correctamente.
                          Todavía no se ha realizado ningún pedido.
                        </p>
                      )}

                      {/* Opciones de envío del pedido.
                  Recibe el método seleccionado y una función
                  para actualizarlo desde este componente. */}

                      <ShippingOptions
                        tipoEnvio={tipoEnvio}
                        onCambiarEnvio={setTipoEnvio}
                      />

                      {/* Mostramos los métodos de pago debajo de los envíos.
                   Pasamos el valor actual y la función para actualizarlo. */}
                      <PaymentOptions
                        metodoPago={metodoPago}
                        onCambiarPago={setMetodoPago}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="checkout-columna-resumen">
                  <h2>Resumen de tu pedido</h2>
                  <p>Artículos: {carrito.length}</p>
                  <ul className="checkout-lista-productos">
                    {carritoAgrupado.map((producto) => (
                      <li key={producto.id} className="checkout-item-producto">
                        <img src={producto.imagen} alt={producto.nombre} />

                        <div className="checkout-info-producto">
                          <h3>{producto.nombre}</h3>

                          <p>
                            {formatearPrecio(producto.precio)} ×{" "}
                            {producto.cantidad}
                          </p>
                        </div>

                        <strong>
                          {formatearPrecio(
                            Number(producto.precio) * producto.cantidad,
                          )}
                        </strong>
                      </li>
                    ))}
                  </ul>
                  <div className="checkout-subtotal">
                    <span>Subtotal:</span>
                    <strong>{formatearPrecio(subtotal)}</strong>
                  </div>
                  {/* Mostramos los gastos de envío cuando el cliente continúa como invitado. */}
                  {invitadoSeleccionado && (
                    <div className="checkout-total-pedido">
                      {/* Gastos correspondientes al envío seleccionado */}
                      <div>
                        <span>Gastos de envío:</span>
                        <strong>{formatearPrecio(costeEnvio)}</strong>
                      </div>

                      {/* Importe final: subtotal de productos + envío */}
                      <div>
                        <span>Total del pedido:</span>
                        <strong>{formatearPrecio(totalPedido)}</strong>
                      </div>
                      {/* Mostramos el nombre del método de pago seleccionado.
    El operador ternario decide qué texto presentar. */}
                      <div>
                        <span>Método de pago:</span>

                        <strong>
                          {metodoPago === "tarjeta"
                            ? "Tarjeta"
                            : "Transferencia bancaria"}
                        </strong>
                      </div>
                    </div>
                  )}

                  {/* NUEVO: botón para confirmar el pedido.
                  Solo aparece cuando el cliente continúa como invitado. */}
                  {invitadoSeleccionado && (
                    <button
                      type="button"
                      className="checkout-confirmar"
                      onClick={confirmarPedidoDemo}
                      disabled={datosClienteConfirmados === null}
                    >
                      Confirmar pedido de demostración
                    </button>
                  )}
                </div>
              </div>

              <p className="checkout-aviso">
                El pago online estará disponible cuando integremos la pasarela
                de pago con el backend.
              </p>
              <Link to="/carrito" className="checkout-volver">
                Volver al carrito
              </Link>
            </div>
          )}
          {/* Cerramos los contenedores de la animación */}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

export default CheckoutPage;
