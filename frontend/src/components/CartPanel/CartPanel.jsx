import { X, Trash2, Plus, Minus } from "lucide-react";
import "./CartPanel.css";

function CartPanel({
  abierto,
  carrito,
  onCerrar,
  onEliminar,
  onSumar,
  onRestar,
  onVerCarrito,
  onPagar,
}) {
  //Calcular el precio total de los productos
  const total = carrito.reduce(
    (acumulado, producto) => acumulado + producto.precio,
    0,
  );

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

  return (
    <aside
      id="panel-carrito"
      className={`panel-carrito ${abierto ? "abierto" : ""}`}
      aria-label="Carrito de compra"
      aria-hidden={!abierto}
      inert={!abierto}
    >
      <div className="panel-carrito-cabecera">
        <h2> Tu carrito ({carrito.length})</h2>

        <button
          type="button"
          className="cerrar-carrito"
          onClick={onCerrar}
          arial-label="Cerrar carrito"
        >
          <X size={24} />
        </button>
      </div>

      {carrito.length === 0 ? (
        <p>Tu carrito está vacío</p>
      ) : (
        <>
          <ul className="carrito-lista">
            {carritoAgrupado.map((producto) => (
              <li key={`${producto.id}`} className="carrito-item">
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
                    >
                      <Plus size={16} />
                    </button>
                  </div>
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
            ))}
          </ul>
          <div className="carrito-total">
            <span>Total:</span>
            <strong>{total.toFixed(2)} €</strong>
          </div>
          <button type="button" className="ver-carrito" onClick={onVerCarrito}>
            Ver carrito
          </button>
          <button type="button" className="pagar-carrito" onClick={onPagar}>
            Pagar
          </button>
        </>
      )}
      <button type="button" className="seguir-comprando" onClick={onCerrar}>
        Seguir comprando
      </button>
    </aside>
  );
}
export default CartPanel;
