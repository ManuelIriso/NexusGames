/* Resume un producto del catálogo, enlaza a su ficha y delega en App la adición de unidades al carrito. */

import "./ProductCard.css";
import { CircleCheck, CircleX } from "lucide-react";

// Permite navegar sin recargar la aplicación.
import { Link } from "react-router";

function ProductCard({ producto, agregarAlCarrito }) {
  // Comprobamos si existen unidades disponibles.
  // La tarjeta muestra disponibilidad; la API también proporciona el stock.
  const disponible = Number(producto.stock) > 0;

  return (
    <article className="producto">
      <img
        src={producto.imagen}
        alt={producto.nombre}
        className="producto-imagen"
      />

      <h3>{producto.nombre}</h3>

      <p className="precio">{Number(producto.precio).toFixed(2)} €</p>

      <p className="categoria">Categoría: {producto.categoria}</p>

      {/* Estado de disponibilidad del producto */}

      {/* Disponibilidad del producto */}
      <div
        className={`producto-disponibilidad ${
          disponible
            ? "producto-disponibilidad--disponible"
            : "producto-disponibilidad--agotado"
        }`}
      >
        {disponible ? (
          <CircleCheck size={18} aria-hidden="true" />
        ) : (
          <CircleX size={18} aria-hidden="true" />
        )}

        <span>{disponible ? "Disponible" : "Agotado"}</span>
      </div>

      {/* El cliente puede consultar el detalle
          aunque el producto esté agotado. */}
      <Link to={`/producto/${producto.id}`} className="boton-ver">
        Ver producto
      </Link>

      {/* Si no hay stock, deshabilitamos la compra. */}
      <button
        type="button"
        className="boton-agregar"
        onClick={() => agregarAlCarrito(producto)}
        disabled={!disponible}
      >
        {disponible ? "Añadir al carrito" : "No disponible"}
      </button>
    </article>
  );
}

export default ProductCard;
