/* Vista lateral del carrito compartido. Agrupa unidades para mostrarlas por producto y delega los cambios de cantidad en App. */

import { X, Trash2, Plus, Minus } from "lucide-react";
import "./CartPanel.css";
import { agruparProductos } from "../../utils/carritoUtils";

function CartPanel({
  abierto,
  carrito,
  productos = [],
  cargandoProductos = false,
  errorProductos = "",
  onCerrar,
  onEliminar,
  onSumar,
  onRestar,
  onVerCarrito,
  onPagar,
}) {
  const total = carrito.reduce(
    (acumulado, producto) => acumulado + Number(producto.precio),
    0,
  );

  const carritoAgrupado = agruparProductos(carrito);

  // Consultamos el stock del catálogo actualizado.
  // Consulta las existencias del catálogo recibido para decidir qué incrementos permite la interfaz.
  function obtenerStock(id) {
    const producto = productos.find((item) => Number(item.id) === Number(id));

    return Math.max(0, Number(producto?.stock ?? 0));
  }

  const stockComprobado = !cargandoProductos && !errorProductos;

  // Revisamos si algún artículo supera las existencias.
  const hayProblemasStock = carritoAgrupado.some(
    (producto) => Number(producto.cantidad) > obtenerStock(producto.id),
  );

  const puedePagar =
    carrito.length > 0 && stockComprobado && !hayProblemasStock;

  return (
    <aside
      id="panel-carrito"
      className={`panel-carrito ${abierto ? "abierto" : ""}`}
      aria-label="Carrito de compra"
      aria-hidden={!abierto}
      inert={!abierto}
    >
      <div className="panel-carrito-cabecera">
        <h2>Tu carrito ({carrito.length})</h2>

        <button
          type="button"
          className="cerrar-carrito"
          onClick={onCerrar}
          aria-label="Cerrar carrito"
        >
          <X size={24} />
        </button>
      </div>

      {carrito.length === 0 ? (
        <p>Tu carrito está vacío</p>
      ) : (
        <>
          {!stockComprobado && (
            <p className="carrito-stock-aviso" role="status">
              {cargandoProductos
                ? "Comprobando disponibilidad..."
                : "No se pudo comprobar el stock. Inténtalo más tarde."}
            </p>
          )}

          <ul className="carrito-lista">
            {carritoAgrupado.map((producto) => {
              const stockActual = obtenerStock(producto.id);

              const superaStock = Number(producto.cantidad) > stockActual;

              const alcanzaLimite = Number(producto.cantidad) >= stockActual;

              return (
                <li key={producto.id} className="carrito-item">
                  <img src={producto.imagen} alt="" />

                  <div className="carrito-item-info">
                    <h3>{producto.nombre}</h3>

                    <p>{Number(producto.precio).toFixed(2)} €</p>

                    <div className="controles-cantidad">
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
                      <p className="carrito-stock-aviso" role="alert">
                        {stockActual === 0
                          ? "Producto agotado o no disponible."
                          : "La cantidad solicitada supera las existencias. Reduce las unidades."}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    className="eliminar-producto"
                    aria-label={`Eliminar ${producto.nombre} del carrito`}
                    onClick={() => onEliminar(producto.id)}
                  >
                    <Trash2 size={20} />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="carrito-total">
            <span>Total:</span>
            <strong>{total.toFixed(2)} €</strong>
          </div>

          <button type="button" className="ver-carrito" onClick={onVerCarrito}>
            Ver carrito
          </button>

          <button
            type="button"
            className="pagar-carrito"
            onClick={onPagar}
            disabled={!puedePagar}
          >
            Pagar
          </button>

          {stockComprobado && hayProblemasStock && (
            <p className="carrito-stock-aviso" role="alert">
              Revisa las cantidades del carrito antes de continuar.
            </p>
          )}
        </>
      )}

      <button type="button" className="seguir-comprando" onClick={onCerrar}>
        Seguir comprando
      </button>
    </aside>
  );
}

export default CartPanel;
