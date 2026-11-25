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

  // Indica si estamos registrando una compra en MySQL.
  const [enviandoPedido, setEnviandoPedido] = useState(false);

  // Almacena cualquier error devuelto por el backend.
  const [errorPedido, setErrorPedido] = useState("");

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

  async function confirmarPedidoDemo() {
    // Evitamos compras duplicadas y datos incompletos.
    if (enviandoPedido || carrito.length === 0 || !datosClienteConfirmados) {
      return;
    }

    setEnviandoPedido(true);
    setErrorPedido("");

    try {
      // Preparamos los datos que espera nuestra API.
      const datosPedido = {
        cliente: {
          nombre: datosClienteConfirmados.nombre,
          apellidos: datosClienteConfirmados.apellidos,
          email: datosClienteConfirmados.email,
          telefono: datosClienteConfirmados.telefono || "",
          direccion:
            datosClienteConfirmados.direccion ??
            datosClienteConfirmados.calle ??
            "",
          codigoPostal: datosClienteConfirmados.codigoPostal,

          ciudad:
            datosClienteConfirmados.localidad ??
            datosClienteConfirmados.ciudad ??
            "",

          provincia: datosClienteConfirmados.provincia,
        },

        tipoEnvio,
        metodoPago,

        productos: carritoAgrupado.map((producto) => ({
          id: Number(producto.id),
          cantidad: Number(producto.cantidad),
        })),
      };

      // Enviamos el pedido a Express.
      const respuesta = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(datosPedido),
      });

      const resultado = await respuesta.json().catch(() => null);

      // Si el servidor rechaza el pedido, no vaciamos el carrito.
      if (!respuesta.ok || !resultado?.pedido) {
        throw new Error(
          resultado?.error || "No se pudo registrar el pedido en el servidor.",
        );
      }

      const pedidoServidor = resultado.pedido;

      // Recuperamos las imágenes del frontend, pero utilizamos
      // los productos y precios confirmados por MySQL.
      const productosConfirmados = pedidoServidor.productos.map(
        (productoServidor) => {
          const productoLocal = carritoAgrupado.find(
            (producto) => Number(producto.id) === productoServidor.id,
          );

          return {
            id: productoServidor.id,
            nombre: productoServidor.nombre,
            imagen: productoLocal?.imagen || "",
            precio: productoServidor.precioUnitario,
            cantidad: productoServidor.cantidad,
          };
        },
      );

      // Conservamos la estructura que utiliza OrderConfirmation.
      const nuevoPedido = {
        id: pedidoServidor.id,
        cliente: { ...datosClienteConfirmados },
        productos: productosConfirmados,
        tipoEnvio,
        metodoPago,
        subtotal: pedidoServidor.subtotal,
        costeEnvio: pedidoServidor.gastosEnvio,
        total: pedidoServidor.total,
      };

      // Solo confirmamos la compra cuando MySQL la ha registrado.
      setPedidoDemo(nuevoPedido);

      // Actualizamos el historial mostrado en Mi cuenta.
      onPedidoConfirmado(nuevoPedido);

      // Vaciamos el carrito tras la respuesta satisfactoria.
      onVaciarCarrito();
    } catch (error) {
      console.error("Error al confirmar pedido:", error);

      setErrorPedido(
        error.message || "Ha ocurrido un error al registrar el pedido.",
      );
    } finally {
      setEnviandoPedido(false);
    }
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
                      disabled={
                        datosClienteConfirmados === null || enviandoPedido
                      }
                    >
                      {enviandoPedido
                        ? "Registrando pedido..."
                        : "Confirmar pedido de demostración"}
                    </button>
                  )}

                  {/* Mostramos los errores devueltos por el servidor */}
                  {errorPedido && (
                    <p className="checkout-error-pedido" role="alert">
                      {errorPedido}
                    </p>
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
