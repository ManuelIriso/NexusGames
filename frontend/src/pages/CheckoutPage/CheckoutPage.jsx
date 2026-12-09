/* Coordina compra como invitado o con sesión, selección de dirección, envío y pago. Consume los routers de direcciones, pedidos y Stripe y presenta el resultado confirmado. */

import { Link, useSearchParams } from "react-router";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import "./CheckoutPage.css";

import { agruparProductos } from "../../utils/carritoUtils";

import CheckoutForm from "../../components/CheckoutForm/CheckoutForm";
import CheckoutAccess from "../../components/CheckoutAccess/CheckoutAccess";
import ShippingOptions from "../../components/ShippingOptions/ShippingOptions";
import PaymentOptions from "../../components/PaymentOptions/PaymentOptions";
import OrderConfirmation from "../../components/OrderConfirmation/OrderConfirmation";
import TransferInstructions from "../../components/TransferInstructions/TransferInstructions";

// Coincide con la validación de pedidosRoutes.js y con pedidos.direccion.
const MAXIMO_DIRECCION = 255;

// Adapta una dirección guardada al formulario de pedido. Si el destinatario
// difiere del titular, interpreta la primera palabra como nombre y el resto
// como apellidos; comprueba campos obligatorios y el formato del código postal.
function clienteDesdeDireccion(usuario, direccion) {
  if (!usuario || !direccion) return null;

  const destinatario = String(direccion.destinatario || "").trim();
  const nombreCuenta = String(usuario.nombre || "").trim();
  const apellidosCuenta = String(usuario.apellidos || "").trim();

  const nombreCompletoCuenta =
    `${nombreCuenta} ${apellidosCuenta}`.trim();

  const esTitular =
    destinatario.toLocaleLowerCase("es-ES") ===
    nombreCompletoCuenta.toLocaleLowerCase("es-ES");

  const partesNombre = destinatario.split(/\s+/).filter(Boolean);

  const datos = {
    nombre: esTitular ? nombreCuenta : partesNombre[0] || "",
    apellidos: esTitular
      ? apellidosCuenta
      : partesNombre.slice(1).join(" "),
    email: String(usuario.email || "").trim(),
    telefono: String(usuario.telefono || "").trim(),
    // La calle guardada ya contiene los detalles de entrega que añadió el usuario.
    direccion: String(direccion.calle || "").trim(),
    codigoPostal: String(direccion.codigoPostal || "").trim(),
    ciudad: String(direccion.ciudad || "").trim(),
    provincia: String(direccion.provincia || "").trim(),
  };

  const obligatorios = [
    "nombre",
    "apellidos",
    "email",
    "direccion",
    "codigoPostal",
    "ciudad",
    "provincia",
  ];

  const completos = obligatorios.every((campo) => datos[campo]);

  if (!completos || !/^\d{5}$/.test(datos.codigoPostal)) {
    return null;
  }

  return datos;
}

function CheckoutPage({
  carrito,
  onPedidoConfirmado,
  onVaciarCarrito,
}) {
  // ==========================================
  // ESTADOS DE AUTENTICACIÓN
  // ==========================================

  const [usuarioAutenticado, setUsuarioAutenticado] = useState(null);
  const [comprobandoSesion, setComprobandoSesion] = useState(true);
  const [errorSesion, setErrorSesion] = useState("");
  const [invitadoSeleccionado, setInvitadoSeleccionado] =
    useState(false);

  // ==========================================
  // ESTADOS DE DIRECCIONES GUARDADAS
  // ==========================================

  const [direcciones, setDirecciones] = useState([]);
  const [cargandoDirecciones, setCargandoDirecciones] =
    useState(true);
  const [errorDirecciones, setErrorDirecciones] = useState("");
  const [modoDireccion, setModoDireccion] = useState("manual");
  const [direccionId, setDireccionId] = useState("");

  // ==========================================
  // ESTADOS DEL CHECKOUT
  // ==========================================

  const [tipoEnvio, setTipoEnvio] = useState("estandar");
  const [metodoPago, setMetodoPago] = useState("tarjeta");

  const [datosClienteConfirmados, setDatosClienteConfirmados] =
    useState(null);

  const [pedidoDemo, setPedidoDemo] = useState(null);
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [errorPedido, setErrorPedido] = useState("");

  // ==========================================
  // ESTADOS DE STRIPE
  // ==========================================

  const [parametros, setParametros] = useSearchParams();

  const sesionStripe = parametros.get("session_id");

  const pagoCancelado =
    parametros.get("pago") === "cancelado";

  // Recuerda la sesión ya aplicada a esta vista entre renderizados.
  // La deduplicación del pedido se realiza en MySQL desde stripeRoutes.js.
  const sesionProcesada = useRef(null);

  const [errorStripe, setErrorStripe] = useState("");

  // ==========================================
  // VERIFICAR EL PAGO AL REGRESAR DE STRIPE
  // ==========================================

  useEffect(() => {
    if (
      !sesionStripe ||
      sesionProcesada.current === sesionStripe
    ) {
      return;
    }

    const controlador = new AbortController();

    async function confirmarPagoStripe() {
      try {
        // POST /api/stripe/confirmar envía sessionId con la cookie.
        // El JSON con el pedido sirve para reconstruir la confirmación visual.
        const respuesta = await fetch(
          "/api/stripe/confirmar",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "same-origin",
            signal: controlador.signal,
            body: JSON.stringify({
              sessionId: sesionStripe,
            }),
          },
        );

        const resultado = await respuesta.json().catch(() => null);

        if (controlador.signal.aborted) return;

        if (!respuesta.ok || !resultado?.pedido) {
          throw new Error(
            resultado?.error ||
              "No se pudo verificar el pago.",
          );
        }

        const pedido = resultado.pedido;

        const nuevoPedido = {
          ...pedido,

          productos: pedido.productos.map((producto) => ({
            id: producto.id,
            nombre: producto.nombre,
            precio: producto.precioUnitario,
            cantidad: producto.cantidad,

            imagen:
              carrito.find(
                (item) =>
                  Number(item.id) === Number(producto.id),
              )?.imagen || "",
          })),
        };

        // La confirmación actualiza App, vacía el carrito y elimina el
        // identificador de Stripe de la URL para completar el retorno.
        sesionProcesada.current = sesionStripe;

        setPedidoDemo(nuevoPedido);
        setErrorStripe("");

        onPedidoConfirmado(nuevoPedido);
        onVaciarCarrito();

        // Limpiamos los parámetros de la URL.
        setParametros({}, { replace: true });
      } catch (error) {
        if (!controlador.signal.aborted) {
          setErrorStripe(error.message);
        }
      }
    }

    confirmarPagoStripe();

    return () => controlador.abort();
  }, [
    sesionStripe,
    carrito,
    onPedidoConfirmado,
    onVaciarCarrito,
    setParametros,
  ]);

  // ==========================================
  // SESIÓN DEL CLIENTE
  // ==========================================

  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarAutenticacion() {
      try {
        // GET /api/auth/me identifica al cliente mediante la cookie.
        // Una sesión reconocida habilita el uso de datos de la cuenta.
        const respuesta = await fetch("/api/auth/me", {
          credentials: "same-origin",
          signal: controlador.signal,
        });

        if (controlador.signal.aborted) return;

        if (respuesta.status === 401) {
          setUsuarioAutenticado(null);
          return;
        }

        if (!respuesta.ok) {
          throw new Error(
            "No se pudo comprobar la sesión de usuario.",
          );
        }

        const datos = await respuesta.json();

        const usuario =
          datos &&
          Object.prototype.hasOwnProperty.call(datos, "usuario")
            ? datos.usuario
            : (datos?.user ?? datos);

        if (usuario === null) {
          setUsuarioAutenticado(null);
          return;
        }

        if (!usuario?.id) {
          throw new Error(
            "El servidor no ha devuelto una sesión válida.",
          );
        }

        if (!controlador.signal.aborted) {
          setUsuarioAutenticado(usuario);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error(
            "Error al comprobar la sesión:",
            error,
          );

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
  // RECUPERAR LAS DIRECCIONES DE MYSQL
  // ==========================================

  useEffect(() => {
    if (!usuarioAutenticado?.id) return;

    const controlador = new AbortController();

    async function cargarDirecciones() {
      setCargandoDirecciones(true);
      setErrorDirecciones("");

      try {
        // GET /api/direcciones carga la libreta de la cuenta. El efecto se
        // repite al cambiar el usuario y cancela la consulta anterior.
        const respuesta = await fetch("/api/direcciones", {
          credentials: "same-origin",
          signal: controlador.signal,
        });

        const lista = await respuesta.json().catch(() => null);

        if (!respuesta.ok || !Array.isArray(lista)) {
          throw new Error(
            lista?.error ||
              "No se pudieron consultar tus direcciones guardadas.",
          );
        }

        if (controlador.signal.aborted) return;

        setDirecciones(lista);

        if (lista.length > 0) {
          const predeterminada =
            lista.find(
              (direccion) =>
                direccion.predeterminada === true ||
                direccion.predeterminada === 1 ||
                direccion.predeterminada === "1",
            ) || lista[0];

          setDireccionId(String(predeterminada.id));
          setModoDireccion("guardada");
        } else {
          setDireccionId("");
          setModoDireccion("manual");
        }
      } catch (error) {
        if (controlador.signal.aborted) return;

        console.error(
          "Error al recuperar las direcciones:",
          error,
        );

        setErrorDirecciones(error.message);

        setDireccionId("");
        setModoDireccion("manual");
      } finally {
        if (!controlador.signal.aborted) {
          setCargandoDirecciones(false);
        }
      }
    }

    cargarDirecciones();

    return () => controlador.abort();
  }, [usuarioAutenticado?.id]);

  // ==========================================
  // SELECCIONAR UNA DIRECCIÓN GUARDADA
  // ==========================================

  // Transforma la dirección seleccionada al formato de cliente del pedido.
  function seleccionarDireccion(id) {
    if (enviandoPedido) return;

    setDireccionId(id);
    setModoDireccion("guardada");
    setDatosClienteConfirmados(null);
    setErrorPedido("");
  }

  // ==========================================
  // INTRODUCIR OTRA DIRECCIÓN
  // ==========================================

  function usarOtraDireccion() {
    if (enviandoPedido) return;

    setModoDireccion("manual");
    setDatosClienteConfirmados(null);
    setErrorPedido("");
  }

  // ==========================================
  // DETERMINAR QUÉ MOSTRAR
  // ==========================================

  const mostrarFormulario =
    !comprobandoSesion &&
    !errorSesion &&
    (usuarioAutenticado !== null || invitadoSeleccionado);

  const usarFormularioManual =
    usuarioAutenticado === null ||
    (!cargandoDirecciones && modoDireccion === "manual");

  const direccionElegida = direcciones.find(
    (direccion) => String(direccion.id) === direccionId,
  );

  const datosClienteParaPedido =
    usuarioAutenticado !== null &&
    modoDireccion === "guardada"
      ? clienteDesdeDireccion(
          usuarioAutenticado,
          direccionElegida,
        )
      : datosClienteConfirmados;

  // ==========================================
  // CÁLCULOS DEL PEDIDO
  // ==========================================

  // Estimación con los precios locales; el servidor fija los importes del pedido.
  const subtotal = carrito.reduce(
    (acumulado, producto) =>
      acumulado + Number(producto.precio),
    0,
  );

  const costeEnvio =
    tipoEnvio === "estandar" ? 4.95 : 8.95;

  const totalPedido = subtotal + costeEnvio;

  const formatearPrecio = (precio) =>
    Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });

  const carritoAgrupado = agruparProductos(carrito);

  // ==========================================
  // CONFIRMAR PEDIDO O INICIAR PAGO CON STRIPE
  // ==========================================

  // Valida las selecciones del checkout y envía al servidor el pedido. La tarjeta abre Stripe; la transferencia se registra desde aquí.
  async function confirmarPedidoDemo() {
    if (
      enviandoPedido ||
      carrito.length === 0 ||
      !datosClienteParaPedido ||
      !mostrarFormulario ||
      (usuarioAutenticado !== null && cargandoDirecciones)
    ) {
      return;
    }

    // Las direcciones guardadas no pasan por el formulario manual.
    if (datosClienteParaPedido.direccion.length > MAXIMO_DIRECCION) {
      setErrorPedido(
        `La dirección de entrega debe tener como máximo ${MAXIMO_DIRECCION} caracteres. Corrígela en Mi perfil o introduce otra dirección.`,
      );
      return;
    }

    setEnviandoPedido(true);
    setErrorPedido("");

    const datosCliente = {
      ...datosClienteParaPedido,
    };

    try {
      // Comprobamos la sesión del usuario registrado.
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
          datosSesion?.usuario ??
          datosSesion?.user ??
          datosSesion;

        if (
          String(usuarioActual?.id) !==
          String(usuarioAutenticado.id)
        ) {
          throw new Error(
            "La cuenta activa ha cambiado. " +
              "Recarga el checkout antes de comprar.",
          );
        }
      }

      // Ambos métodos envían la misma dirección completa. El país se muestra
      // en el checkout como destino fijo y no forma parte del pedido.
      const datosPedido = {
        cliente: {
          nombre: datosCliente.nombre,
          apellidos: datosCliente.apellidos,
          email: datosCliente.email,
          telefono: datosCliente.telefono || "",

          direccion: datosCliente.direccion,

          codigoPostal: datosCliente.codigoPostal,

          ciudad:
            datosCliente.localidad ??
            datosCliente.ciudad ??
            "",

          provincia: datosCliente.provincia,
        },

        tipoEnvio,
        metodoPago,

        productos: carritoAgrupado.map((producto) => ({
          id: Number(producto.id),
          cantidad: Number(producto.cantidad),
        })),
      };

      // Elegimos la ruta dependiendo del método de pago.
      const ruta =
        metodoPago === "tarjeta"
          ? "/api/stripe/crear-sesion"
          : "/api/pedidos";

      // POST envía el pedido en JSON. Stripe devuelve una URL y pedidosRoutes devuelve la compra registrada con los importes del servidor.
      const respuesta = await fetch(ruta, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(datosPedido),
      });

      const resultado = await respuesta.json().catch(() => null);

      // ==========================================
      // PAGO MEDIANTE TARJETA
      // ==========================================

      if (metodoPago === "tarjeta") {
        if (!respuesta.ok || !resultado?.url) {
          throw new Error(
            resultado?.error ||
              "No se pudo iniciar el pago con Stripe.",
          );
        }

        // Redirigimos a la pasarela de pago.
        window.location.assign(resultado.url);

        return;
      }

      // ==========================================
      // TRANSFERENCIA BANCARIA SIMULADA
      // ==========================================

      if (!respuesta.ok || !resultado?.pedido) {
        throw new Error(
          resultado?.error ||
            "No se pudo registrar el pedido en el servidor.",
        );
      }

      const pedidoServidor = resultado.pedido;

      const productosConfirmados =
        pedidoServidor.productos.map((productoServidor) => {
          const productoLocal = carritoAgrupado.find(
            (producto) =>
              Number(producto.id) ===
              Number(productoServidor.id),
          );

          return {
            id: productoServidor.id,
            nombre: productoServidor.nombre,
            imagen: productoLocal?.imagen || "",
            precio: productoServidor.precioUnitario,
            cantidad: productoServidor.cantidad,
          };
        });

      // La respuesta de transferencia confirma el registro y devuelve sus
      // importes. La dirección que mostramos es la enviada en esa petición.
      const nuevoPedido = {
        id: pedidoServidor.id,
        cliente: datosPedido.cliente,
        productos: productosConfirmados,
        tipoEnvio,
        metodoPago,
        estadoPago: pedidoServidor.estadoPago,
        subtotal: pedidoServidor.subtotal,
        costeEnvio: pedidoServidor.gastosEnvio,
        total: pedidoServidor.total,
      };

      setPedidoDemo(nuevoPedido);

      onPedidoConfirmado(nuevoPedido);
      onVaciarCarrito();
    } catch (error) {
      console.error("Error al confirmar el pedido:", error);

      setErrorPedido(
        error.message ||
          "Ha ocurrido un error al registrar el pedido.",
      );
    } finally {
      setEnviandoPedido(false);
    }
  }

  // ==========================================
  // INTERFAZ DEL CHECKOUT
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
            {pedidoDemo
              ? "Resumen de la compra simulada"
              : sesionStripe
                ? "Verificación del pago"
                : "Finalizar compra"}
          </h1>

         {pedidoDemo ? (
  <>
    <OrderConfirmation pedido={pedidoDemo} />

    {pedidoDemo.metodoPago === "transferencia" && (
      <TransferInstructions pedido={pedidoDemo} />
    )}

    {pedidoDemo.metodoPago === "tarjeta" &&
      pedidoDemo.estadoPago === "pagado" && (
        <p
          className="checkout-datos-confirmados"
          role="status"
        >
          Pago con tarjeta confirmado correctamente
          por Stripe en el entorno de pruebas.
        </p>
      )}
  </>
          ) : sesionStripe ? (
            <div className="checkout-contenido">
              {errorStripe ? (
                <>
                  <p
                    className="checkout-error-pedido"
                    role="alert"
                  >
                    {errorStripe}
                  </p>

                  <p>
                    No vuelvas a pagar si Stripe ya ha
                    aceptado el pago.
                  </p>

                  <button
                    type="button"
                    className="checkout-confirmar"
                    onClick={() => window.location.reload()}
                  >
                    Volver a comprobar el pago
                  </button>
                </>
              ) : (
                <p role="status">
                  Comprobando el pago con Stripe...
                </p>
              )}
            </div>
          ) : carrito.length === 0 ? (
            <div className="checkout-contenido">
              <p>Tu carrito está vacío.</p>

              <Link to="/" className="checkout-volver">
                Volver a la tienda
              </Link>
            </div>
          ) : (
            <div className="checkout-contenido">
              {pagoCancelado && (
                <p
                  className="checkout-error-pedido"
                  role="status"
                >
                  Has vuelto sin completar el pago.
                  Tu carrito sigue disponible.
                </p>
              )}

              {/* ACCESO DEL CLIENTE */}

              {comprobandoSesion ? (
                <p role="status">
                  Comprobando tu sesión...
                </p>
              ) : errorSesion ? (
                <p
                  className="checkout-error-pedido"
                  role="alert"
                >
                  {errorSesion}
                </p>
              ) : usuarioAutenticado !== null ? (
                <div
                  className="checkout-datos-confirmados"
                  role="status"
                >
                  <strong>
                    Estás comprando con tu cuenta de Nexus Games.
                  </strong>

                  <p>
                    {usuarioAutenticado.nombre
                      ? `Hola, ${usuarioAutenticado.nombre}. `
                      : ""}
                    Tu pedido quedará asociado a tu perfil.
                  </p>

                  <p>
                    Selecciona una dirección guardada
                    o introduce una nueva.
                  </p>
                </div>
              ) : (
                <CheckoutAccess
                  invitadoSeleccionado={invitadoSeleccionado}
                  onContinuarInvitado={() =>
                    setInvitadoSeleccionado(true)
                  }
                />
              )}

              {/* COLUMNAS DEL CHECKOUT */}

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
                      {/* DIRECCIONES DEL USUARIO REGISTRADO */}

                      {usuarioAutenticado !== null && (
                        <section aria-label="Dirección de entrega">
                          <h2>Dirección de entrega</h2>
                          {modoDireccion === "guardada" && <p>País: España</p>}

                          {cargandoDirecciones ? (
                            <p role="status">
                              Cargando tus direcciones guardadas...
                            </p>
                          ) : (
                            <>
                              {errorDirecciones && (
                                <p
                                  className="checkout-error-pedido"
                                  role="alert"
                                >
                                  {errorDirecciones} Puedes
                                  introducir una dirección nueva.
                                </p>
                              )}

                              {/* LISTADO DE DIRECCIONES */}

                              {direcciones.length > 0 ? (
                                <div
                                  style={{
                                    display: "grid",
                                    gap: "12px",
                                    marginBottom: "15px",
                                  }}
                                >
                                  {direcciones.map((direccion) => {
                                    const seleccionada =
                                      modoDireccion === "guardada" &&
                                      direccionId ===
                                        String(direccion.id);

                                    const predeterminada =
                                      direccion.predeterminada === true ||
                                      direccion.predeterminada === 1 ||
                                      direccion.predeterminada === "1";

                                    return (
                                      <label
                                        key={direccion.id}
                                        style={{
                                          display: "flex",
                                          alignItems: "flex-start",
                                          gap: "12px",
                                          padding: "14px",
                                          border: seleccionada
                                            ? "2px solid #d9b66f"
                                            : "1px solid #777",
                                          borderRadius: "10px",
                                          cursor: "pointer",
                                        }}
                                      >
                                        <input
                                          type="radio"
                                          name="direccion-checkout"
                                          checked={seleccionada}
                                          onChange={() =>
                                            seleccionarDireccion(
                                              String(direccion.id),
                                            )
                                          }
                                          disabled={enviandoPedido}
                                          style={{
                                            marginTop: "4px",
                                            accentColor: "#d9b66f",
                                          }}
                                        />

                                        <span>
                                          <strong>
                                            {direccion.alias}
                                            {predeterminada
                                              ? " (Predeterminada)"
                                              : ""}
                                          </strong>

                                          <span
                                            style={{
                                              display: "block",
                                              marginTop: "4px",
                                            }}
                                          >
                                            {direccion.destinatario}
                                          </span>

                                          <span
                                            style={{
                                              display: "block",
                                            }}
                                          >
                                            {direccion.calle}
                                          </span>

                                          <span
                                            style={{
                                              display: "block",
                                            }}
                                          >
                                            {direccion.codigoPostal}{" "}
                                            {direccion.ciudad},{" "}
                                            {direccion.provincia}
                                          </span>
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              ) : !errorDirecciones ? (
                                <p>
                                  No tienes direcciones guardadas
                                  en tu perfil.
                                </p>
                              ) : null}

                              {/* INTRODUCIR OTRA DIRECCIÓN */}

                              <label
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "12px",
                                  padding: "14px",
                                  marginBottom: "16px",
                                  border:
                                    modoDireccion === "manual"
                                      ? "2px solid #d9b66f"
                                      : "1px solid #777",
                                  borderRadius: "10px",
                                  cursor: "pointer",
                                }}
                              >
                                <input
                                  type="radio"
                                  name="direccion-checkout"
                                  checked={modoDireccion === "manual"}
                                  onChange={usarOtraDireccion}
                                  disabled={enviandoPedido}
                                  style={{
                                    accentColor: "#d9b66f",
                                  }}
                                />

                                <span>
                                  <strong>
                                    Introducir otra dirección
                                  </strong>

                                  <span
                                    style={{
                                      display: "block",
                                    }}
                                  >
                                    Rellenar los datos de envío
                                    para este pedido.
                                  </span>
                                </span>
                              </label>
                            </>
                          )}
                        </section>
                      )}

                      {/* FORMULARIO MANUAL */}

                      {usarFormularioManual && (
                        <>
                          <CheckoutForm
                            key={`${usuarioAutenticado?.id ?? "invitado"}-${modoDireccion}`}
                            onDatosValidados={setDatosClienteConfirmados}
                            maximoDireccion={MAXIMO_DIRECCION}
                          />

                          {datosClienteConfirmados && (
                            <p
                              className="checkout-datos-confirmados"
                              role="status"
                            >
                              Los datos del cliente se han
                              comprobado correctamente. Todavía
                              no se ha realizado ningún pedido.
                            </p>
                          )}
                        </>
                      )}

                      {/* AVISO DE DIRECCIÓN INCOMPLETA */}

                      {usuarioAutenticado !== null &&
                        !cargandoDirecciones &&
                        modoDireccion === "guardada" &&
                        !datosClienteParaPedido && (
                          <p
                            className="checkout-error-pedido"
                            role="alert"
                          >
                            La dirección guardada no tiene todos
                            los datos necesarios del destinatario.
                            Corrígela en Mi perfil o selecciona
                            «Introducir otra dirección».
                          </p>
                        )}

                      {/* MÉTODO DE ENVÍO */}

                      <ShippingOptions
                        tipoEnvio={tipoEnvio}
                        onCambiarEnvio={setTipoEnvio}
                      />

                      {/* MÉTODO DE PAGO */}

                      <PaymentOptions
                        metodoPago={metodoPago}
                        onCambiarPago={setMetodoPago}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* RESUMEN DEL PEDIDO */}

                <div className="checkout-columna-resumen">
                  <h2>Resumen de tu pedido</h2>

                  <p>Artículos: {carrito.length}</p>

                  <ul className="checkout-lista-productos">
                    {carritoAgrupado.map((producto) => (
                      <li
                        key={producto.id}
                        className="checkout-item-producto"
                      >
                        <img
                          src={producto.imagen}
                          alt={producto.nombre}
                        />

                        <div className="checkout-info-producto">
                          <h3>{producto.nombre}</h3>

                          <p>
                            {formatearPrecio(producto.precio)}
                            {" × "}
                            {producto.cantidad}
                          </p>
                        </div>

                        <strong>
                          {formatearPrecio(
                            Number(producto.precio) *
                              producto.cantidad,
                          )}
                        </strong>
                      </li>
                    ))}
                  </ul>

                  {/* SUBTOTAL */}

                  <div className="checkout-subtotal">
                    <span>Subtotal:</span>

                    <strong>
                      {formatearPrecio(subtotal)}
                    </strong>
                  </div>

                  {/* GASTOS DE ENVÍO Y TOTAL */}

                  {mostrarFormulario && (
                    <div className="checkout-total-pedido">
                      <div>
                        <span>Gastos de envío:</span>

                        <strong>
                          {formatearPrecio(costeEnvio)}
                        </strong>
                      </div>

                      <div>
                        <span>Total del pedido:</span>

                        <strong>
                          {formatearPrecio(totalPedido)}
                        </strong>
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

                  {/* CONFIRMAR PEDIDO O PAGAR CON STRIPE */}

                  {mostrarFormulario && (
                    <button
                      type="button"
                      className="checkout-confirmar"
                      onClick={confirmarPedidoDemo}
                      disabled={
                        !datosClienteParaPedido ||
                        enviandoPedido ||
                        (usuarioAutenticado !== null &&
                          cargandoDirecciones)
                      }
                    >
                      {enviandoPedido
                        ? "Procesando pedido..."
                        : metodoPago === "tarjeta"
                          ? "Pagar con Stripe (prueba)"
                          : "Confirmar pedido de demostración"}
                    </button>
                  )}

                  {/* ERRORES DEL SERVIDOR */}

                  {errorPedido && (
                    <p
                      className="checkout-error-pedido"
                      role="alert"
                    >
                      {errorPedido}
                    </p>
                  )}
                </div>
              </div>

              <p className="checkout-aviso">
                Los pagos con tarjeta se realizan en el
                entorno de pruebas de Stripe. No se efectúan
                cobros reales. La transferencia es una demostración.
              </p>

              <Link
                to="/carrito"
                className="checkout-volver"
              >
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
