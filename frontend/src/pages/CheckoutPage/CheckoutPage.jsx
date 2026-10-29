import { Link } from "react-router";
import "./CheckoutPage.css";

function CheckoutPage({ carrito }) {
  // Calcular el subtotal de los productos
  const subtotal = carrito.reduce(
    (acumulado, producto) => acumulado + Number(producto.precio),
    0,
  );

  const formatearPrecio = (precio) =>
    Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });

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
          <h2>Resumen de tu pedido</h2>

          <p>Artículos: {carrito.length}</p>

          <div className="checkout-subtotal">
            <span>Subtotal:</span>
            <strong>{formatearPrecio(subtotal)}</strong>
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
