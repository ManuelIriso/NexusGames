import "./ProductCard.css";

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
