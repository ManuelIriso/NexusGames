import "./ProductCard.css";
// Permite navegar a otra página sin recargar la aplicación.
import { Link } from "react-router";

function ProductCard({ producto, agregarAlCarrito }) {
  return (
    <article className="producto">
      <img
        src={producto.imagen}
        alt={producto.nombre}
        className="producto-imagen"
      />

      <h3>{producto.nombre}</h3>

      <p className="precio">{producto.precio.toFixed(2)} €</p>

      <p className="categoria">Categoría: {producto.categoria}</p>

      {/* Enlace a la página de detalle del producto.
    Utilizamos su identificador para construir la ruta. */}
      <Link to={`/producto/${producto.id}`} className="boton-ver">
        Ver producto
      </Link>

      <button
        type="button"
        className="boton-agregar"
        onClick={() => agregarAlCarrito(producto)}
      >
        Añadir al carrito
      </button>
    </article>
  );
}

export default ProductCard;
