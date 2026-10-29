import { Link } from "react-router";
import { Plus, Minus, Trash2 } from "lucide-react";
import "./CartPage.css";

function CartPage({ carrito, onSumar, onRestar, onEliminar }) {
  // Agrupar productos iguales por su identificador
  const carritoAgrupado = carrito.reduce((agrupados, producto) => {
    const existente = agrupados.find((item) => item.id === producto.id);

    if (existente) {
      existente.cantidad += 1;
    } else {
      agrupados.push({
        ...producto,
        cantidad: 1,
      });
    }

    return agrupados;
  }, []);

  // Calcular subtotal de los artículos
  const subtotal = carrito.reduce(
    (acumulado, producto) => acumulado + Number(producto.precio),
    0,
  );

  // Mostrar precios con formato español
  function formatearPrecio(precio) {
    return Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });
  }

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
            {carritoAgrupado.map((producto) => (
              <li key={producto.id} className="pagina-carrito-item">
                <img
                  src={producto.imagen}
                  alt={producto.nombre}
                  className="pagina-carrito-imagen"
                />

                <div className="pagina-carrito-info">
                  <h2>{producto.nombre}</h2>

                  <p>{formatearPrecio(producto.precio)} / unidad</p>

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
                    >
                      <Plus size={16} />
                    </button>
                  </div>

                  <p className="pagina-carrito-subtotal-producto">
                    Subtotal:{" "}
                    {formatearPrecio(
                      Number(producto.precio) * producto.cantidad,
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
            ))}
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
      <Link to="/checkout" className="pagina-carrito-finalizar">
        Finalizar compra
      </Link>
      <Link to="/" className="volver-tienda">
        Seguir comprando
      </Link>
    </section>
  );
}

export default CartPage;
