import { Link } from "react-router";
import "./CheckoutPage.css";
import { agruparProductos } from "../../utils/carritoUtils";
import CheckoutForm from "../../components/CheckoutForm/CheckoutForm";
import { useState } from "react";
import CheckoutAccess from "../../components/CheckoutAccess/CheckoutAccess";

// Componente que permite seleccionar el método de envío.
import ShippingOptions from "../../components/ShippingOptions/ShippingOptions";

function CheckoutPage({ carrito }) {
  const [invitadoSeleccionado, setInvitadoSeleccionado] = useState(false);

  // Estado que almacena el método de envío elegido.
  // Por defecto seleccionamos el envío estándar.
  const [tipoEnvio, setTipoEnvio] = useState("estandar");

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

  return (
    <section className="pagina-checkout">
      <h1>Finalizar compra</h1>

      {carrito.length === 0 ? (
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
            {invitadoSeleccionado && (
              <div className="checkout-columna-formulario">
                <CheckoutForm />

                {/* Opciones de envío del pedido.
    Recibe el método seleccionado y una función
    para actualizarlo desde este componente. */}

                <ShippingOptions
                  tipoEnvio={tipoEnvio}
                  onCambiarEnvio={setTipoEnvio}
                />
              </div>
            )}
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
                        {formatearPrecio(producto.precio)} × {producto.cantidad}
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
                </div>
              )}
            </div>
          </div>

          <p className="checkout-aviso">
            El pago online estará disponible cuando integremos la pasarela de
            pago con el backend.
          </p>
          <Link to="/carrito" className="checkout-volver">
            Volver al carrito
          </Link>
        </div>
      )}
    </section>
  );
}

export default CheckoutPage;
