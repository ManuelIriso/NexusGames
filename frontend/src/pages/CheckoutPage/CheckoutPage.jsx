import { Link } from "react-router";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import "./CheckoutPage.css";

import { agruparProductos } from "../../utils/carritoUtils";

import CheckoutForm from "../../components/CheckoutForm/CheckoutForm";
import CheckoutAccess from "../../components/CheckoutAccess/CheckoutAccess";
import ShippingOptions from "../../components/ShippingOptions/ShippingOptions";
import PaymentOptions from "../../components/PaymentOptions/PaymentOptions";
import OrderConfirmation from "../../components/OrderConfirmation/OrderConfirmation";

function CheckoutPage({ carrito, onPedidoConfirmado, onVaciarCarrito }) {
  // ==========================================
  // ESTADO DE AUTENTICACIÓN
  // ==========================================

  const [usuarioAutenticado, setUsuarioAutenticado] = useState(null);
  const [comprobandoSesion, setComprobandoSesion] = useState(true);
  const [errorSesion, setErrorSesion] = useState("");

  // La compra como invitado sigue estando disponible.
  const [invitadoSeleccionado, setInvitadoSeleccionado] = useState(false);

  // ==========================================
  // ESTADOS DEL CHECKOUT ORIGINAL
  // ==========================================

  const [tipoEnvio, setTipoEnvio] = useState("estandar");
  const [metodoPago, setMetodoPago] = useState("tarjeta");

  const [datosClienteConfirmados, setDatosClienteConfirmados] = useState(null);

  const [pedidoDemo, setPedidoDemo] = useState(null);
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [errorPedido, setErrorPedido] = useState("");

  // ==========================================
  // COMPROBAMOS LA SESIÓN AL ABRIR EL CHECKOUT
  // ==========================================

  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarAutenticacion() {
      try {
        const respuesta = await fetch("/api/auth/me", {
          credentials: "same-origin",
          signal: controlador.signal,
        });

        if (controlador.signal.aborted) return;

        // Un 401 significa que estamos comprando sin iniciar sesión.
        if (respuesta.status === 401) {
          setUsuarioAutenticado(null);
          return;
        }

        if (!respuesta.ok) {
          throw new Error("No se pudo comprobar la sesión de usuario.");
        }

        const datos = await respuesta.json();

        // Admitimos tanto { usuario: ... } como
        // una respuesta directa con los datos del usuario.
        const usuario = datos?.usuario ?? datos?.user ?? datos;

        if (!usuario || !usuario.id) {
          throw new Error("El servidor no ha devuelto una sesión válida.");
        }

        if (!controlador.signal.aborted) {
          setUsuarioAutenticado(usuario);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error al comprobar la sesión:", error);

          setErrorSesion(
            "No se pudo comprobar tu sesión. " +
              "Recarga la página para intentarlo de nuevo.",
          );
        }
      } finally {
        if (!controlador.signal.aborted) {
          setComprobandoSesion(false);
        }
      }
    }

    comprobarAutenticacion();

    return () => controlador.abort();
  }, []);

  // ==========================================
  // DETERMINAMOS SI PODEMOS MOSTRAR EL FORMULARIO
  // ==========================================

  // Un usuario autenticado no tiene que pulsar
  // el botón de continuar como invitado.
  const mostrarFormulario =
    !comprobandoSesion &&
    !errorSesion &&
    (usuarioAutenticado !== null || invitadoSeleccionado);

  // ==========================================
  // CÁLCULOS DEL PEDIDO
  // ==========================================

  const subtotal = carrito.reduce(
    (acumulado, producto) => acumulado + Number(producto.precio),
    0,
  );

  const costeEnvio = tipoEnvio === "estandar" ? 4.95 : 8.95;

  const totalPedido = subtotal + costeEnvio;

  const formatearPrecio = (precio) =>
    Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });

  const carritoAgrupado = agruparProductos(carrito);

  // ==========================================
  // CONFIRMAR PEDIDO EN MYSQL
  // ==========================================

  async function confirmarPedidoDemo() {
    if (
      enviandoPedido ||
      carrito.length === 0 ||
      !datosClienteConfirmados ||
      !mostrarFormulario
    ) {
      return;
    }

    setEnviandoPedido(true);
    setErrorPedido("");

    try {
      // Si el checkout se abrió con una cuenta iniciada,
      // comprobamos que la sesión sigue siendo válida.
      // Evitamos enviar silenciosamente el pedido como
      // invitado cuando la sesión ha caducado.
      if (usuarioAutenticado !== null) {
        const respuestaSesion = await fetch("/api/auth/me", {
          credentials: "same-origin",
        });

        if (!respuestaSesion.ok) {
          throw new Error(
            "Tu sesión ha caducado. Inicia sesión " +
              "de nuevo antes de confirmar el pedido.",
          );
        }

        const datosSesion = await respuestaSesion.json();

        const usuarioActual =
          datosSesion?.usuario ?? datosSesion?.user ?? datosSesion;

        if (String(usuarioActual?.id) !== String(usuarioAutenticado.id)) {
          throw new Error(
            "La cuenta activa ha cambiado. " +
              "Recarga el checkout antes de comprar.",
          );
        }
      }

      // Preparamos los datos para nuestra API.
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

      // El backend identifica al usuario mediante
      // su cookie de sesión, nunca por un ID del frontend.
      const respuesta = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(datosPedido),
      });

      const resultado = await respuesta.json().catch(() => null);

      if (!respuesta.ok || !resultado?.pedido) {
        throw new Error(
          resultado?.error || "No se pudo registrar el pedido en el servidor.",
        );
      }

      const pedidoServidor = resultado.pedido;

      // Recuperamos las imágenes del frontend,
      // pero los precios los determina MySQL.
      const productosConfirmados = pedidoServidor.productos.map(
        (productoServidor) => {
          const productoLocal = carritoAgrupado.find(
            (producto) => Number(producto.id) === Number(productoServidor.id),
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

      // Mantenemos la estructura de OrderConfirmation.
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

      // Solo confirmamos después de guardar en MySQL.
      setPedidoDemo(nuevoPedido);

      // Conservamos el funcionamiento actual de App.jsx.
      onPedidoConfirmado(nuevoPedido);

      // Vaciamos el carrito tras una respuesta satisfactoria.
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

  // ==========================================
  // INTERFAZ
  // ==========================================

  return (
    <section className="pagina-checkout">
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
              {/* ======================================
                  ACCESO DEL CLIENTE
                  ====================================== */}

              {comprobandoSesion ? (
                <p role="status">Comprobando tu sesión...</p>
              ) : errorSesion ? (
                <p className="checkout-error-pedido" role="alert">
                  {errorSesion}
                </p>
              ) : usuarioAutenticado !== null ? (
                // Usuario con sesión iniciada:
                // no mostramos la opción de invitado.
                <div className="checkout-datos-confirmados" role="status">
                  <strong>Estás comprando con tu cuenta de Nexus Games.</strong>

                  <p>
                    {usuarioAutenticado.nombre
                      ? `Hola, ${usuarioAutenticado.nombre}. `
                      : ""}
                    Tu pedido quedará asociado a tu perfil.
                  </p>

                  <p>
                    Completa los datos de envío para continuar con la compra.
                  </p>
                </div>
              ) : (
                // Usuario sin sesión:
                // mantenemos el componente original.
                <CheckoutAccess
                  invitadoSeleccionado={invitadoSeleccionado}
                  onContinuarInvitado={() => setInvitadoSeleccionado(true)}
                />
              )}

              {/* ======================================
                  FORMULARIO Y RESUMEN
                  ====================================== */}

              <div
                className={
                  mostrarFormulario
                    ? "checkout-columnas checkout-columnas--dos"
                    : "checkout-columnas"
                }
              >
                <AnimatePresence initial={false}>
                  {mostrarFormulario && (
                    <motion.div
                      key="formulario-compra"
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
                      {/* Datos de contacto y dirección */}
                      <CheckoutForm
                        onDatosValidados={setDatosClienteConfirmados}
                      />

                      {datosClienteConfirmados && (
                        <p className="checkout-datos-confirmados" role="status">
                          Los datos del cliente se han comprobado correctamente.
                          Todavía no se ha realizado ningún pedido.
                        </p>
                      )}

                      {/* Método de envío */}
                      <ShippingOptions
                        tipoEnvio={tipoEnvio}
                        onCambiarEnvio={setTipoEnvio}
                      />

                      {/* Método de pago */}
                      <PaymentOptions
                        metodoPago={metodoPago}
                        onCambiarPago={setMetodoPago}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ======================================
                    RESUMEN DEL PEDIDO
                    ====================================== */}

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

                  {/* Subtotal */}
                  <div className="checkout-subtotal">
                    <span>Subtotal:</span>

                    <strong>{formatearPrecio(subtotal)}</strong>
                  </div>

                  {/* Envío, total y método de pago */}
                  {mostrarFormulario && (
                    <div className="checkout-total-pedido">
                      <div>
                        <span>Gastos de envío:</span>

                        <strong>{formatearPrecio(costeEnvio)}</strong>
                      </div>

                      <div>
                        <span>Total del pedido:</span>

                        <strong>{formatearPrecio(totalPedido)}</strong>
                      </div>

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

                  {/* Confirmar compra */}
                  {mostrarFormulario && (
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

                  {/* Errores devueltos por Express */}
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
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

export default CheckoutPage;
