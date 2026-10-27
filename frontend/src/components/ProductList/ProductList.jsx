import ProductCard from "../ProductCard/ProductCard";
import "./ProductList.css";

function ProductList({ productos, agregarAlCarrito }) {
  return (
    <section id="juegos" className="catalogo">
      <h2>Juegos de mesa destacados</h2>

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
