/* Convierte la colección de productos recibida en tarjetas y comparte con cada una la acción de añadir al carrito. */

import ProductCard from "../ProductCard/ProductCard";
import "./ProductList.css";

// Recibimos los productos, la función para añadir al carrito
// y un título y un identificador personalizables.
//
// Si no recibimos título o id, utilizamos los valores originales.
function ProductList({
  productos,
  agregarAlCarrito,
  titulo = "Juegos de mesa destacados",
  id = "juegos",
}) {
  return (
    <section id={id} className="catalogo">
      {/* Mostramos el título recibido desde la página que utiliza el catálogo */}
      <h2>{titulo}</h2>

      <div className="productos">
        {productos.map((producto) => (
          <ProductCard
            key={producto.id}
            producto={producto}
            agregarAlCarrito={agregarAlCarrito}
          />
        ))}
      </div>
    </section>
  );
}

export default ProductList;
