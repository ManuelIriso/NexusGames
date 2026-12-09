/* Vista completa del carrito. Agrupa las unidades recibidas de App, calcula importes para mostrarlos y ofrece la navegación al checkout. */

import { Link } from "react-router";
import { Plus, Minus, Trash2 } from "lucide-react";

import "./CartPage.css";
import { agruparProductos } from "../../utils/carritoUtils";

function CartPage({
  carrito,
  productos = [],
  cargandoProductos = false,
  errorProductos = "",
  onSumar,
  onRestar,
  onEliminar,
}) {
  const carritoAgrupado = agruparProductos(carrito);

  const subtotal = carrito.reduce(
    (acumulado, producto) => acumulado + Number(producto.precio),
    0,
  );

  function formatearPrecio(precio) {
    return Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });
  }

  // Buscamos el stock actual en el catálogo.
  // Usa el catálogo de App como referencia para indicar si la cantidad elegida sigue disponible.
  function obtenerStock(id) {
    const producto = productos.find((item) => Number(item.id) === Number(id));

    return Math.max(0, Number(producto?.stock ?? 0));
  }

  const stockComprobado = !cargandoProductos && !errorProductos;

  const hayProblemasStock = carritoAgrupado.some(
    (producto) => Number(producto.cantidad) > obtenerStock(producto.id),
  );

  const puedeFinalizar =
    carrito.length > 0 && stockComprobado && !hayProblemasStock;

  return (
    <section className="pagina-carrito">
      <h1>Mi carrito de compra</h1>

      {carrito.length === 0 ? (
        <div className="pagina-carrito-contenido">
          <p>Tu carrito está vacío.</p>
        </div>
      ) : (
        <div className="pagina-carrito-contenido">
          <ul className="pagina-carrito-lista">
            {carritoAgrupado.map((producto) => {
              const stockActual = obtenerStock(producto.id);

              const superaStock = Number(producto.cantidad) > stockActual;

              const alcanzaLimite = Number(producto.cantidad) >= stockActual;

              return (
                <li key={producto.id} className="pagina-carrito-item">
                  <img
                    src={producto.imagen}
                    alt={producto.nombre}
                    className="pagina-carrito-imagen"
                  />

                  <div className="pagina-carrito-info">
                    <h2>{producto.nombre}</h2>

                    <p>
                      {formatearPrecio(producto.precio)}
                      {" / unidad"}
                    </p>

                    <div className="pagina-carrito-cantidad">
                      <button
                        type="button"
                        aria-label={`Quitar una unidad de ${producto.nombre}`}
                        onClick={() => onRestar(producto.id)}
                      >
                        <Minus size={16} />
                      </button>

                      <span>{producto.cantidad}</span>

                      <button
                        type="button"
                        aria-label={`Añadir una unidad de ${producto.nombre}`}
                        onClick={() => onSumar(producto.id)}
                        disabled={!stockComprobado || alcanzaLimite}
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    {stockComprobado && superaStock && (
                      <p className="pagina-carrito-stock-aviso" role="alert">
                        {stockActual === 0
                          ? "Producto agotado o no disponible. Elimínalo del carrito."
                          : "La cantidad solicitada supera las existencias. Reduce las unidades."}
                      </p>
                    )}

                    <p className="pagina-carrito-subtotal-producto">
                      Subtotal:{" "}
                      {formatearPrecio(
                        Number(producto.precio) * Number(producto.cantidad),
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="pagina-carrito-eliminar"
                    aria-label={`Eliminar ${producto.nombre} del carrito`}
                    onClick={() => onEliminar(producto.id)}
                  >
                    <Trash2 size={21} />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="pagina-carrito-resumen">
            <h2>Totales del carrito</h2>

            <div className="pagina-carrito-resumen-fila">
              <span>Subtotal:</span>
              <strong>{formatearPrecio(subtotal)}</strong>
            </div>

            <div className="pagina-carrito-resumen-fila">
              <span>Envío:</span>
              <span>Pendiente de calcular</span>
            </div>

            <div className="pagina-carrito-resumen-total">
              <span>Subtotal de artículos:</span>
              <strong>{formatearPrecio(subtotal)}</strong>
            </div>
          </div>
        </div>
      )}

      {!stockComprobado && carrito.length > 0 && (
        <p className="pagina-carrito-stock-aviso" role="status">
          {cargandoProductos
            ? "Comprobando disponibilidad..."
            : "No se pudo comprobar el stock."}
        </p>
      )}

      {stockComprobado && hayProblemasStock && (
        <p className="pagina-carrito-stock-aviso" role="alert">
          Hay artículos sin existencias suficientes. Revisa las cantidades antes
          de finalizar la compra.
        </p>
      )}

      {/* Solo permitimos continuar con stock suficiente */}
      {puedeFinalizar ? (
        <Link to="/checkout" className="pagina-carrito-finalizar">
          Finalizar compra
        </Link>
      ) : (
        <span
          className="pagina-carrito-finalizar pagina-carrito-finalizar--deshabilitado"
          aria-disabled="true"
        >
          Finalizar compra
        </span>
      )}

      <Link to="/" className="volver-tienda">
        Seguir comprando
      </Link>
    </section>
  );
}

export default CartPage;
