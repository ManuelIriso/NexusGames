// Componente reutilizable para mostrar las tarjetas de productos.
import ProductList from "../../components/ProductList/ProductList";

// Estilos exclusivos de la página de catálogo.
import "./CatalogPage.css";

// Página utilizada para mostrar una categoría concreta.
// Recibimos la categoría, el título, los productos
// y la función que añade productos al carrito.
function CatalogPage({ categoria, titulo, productos, agregarAlCarrito }) {
  // Filtramos los productos según la categoría recibida.
  // filter() devuelve un nuevo array con los productos
  // que cumplen la condición, sin modificar el original.
  const productosCategoria = productos.filter(
    (producto) => producto.categoria === categoria,
  );

  return (
    <div className="pagina-catalogo">
      {/* Comprobamos si existen productos de esta categoría */}
      {productosCategoria.length > 0 ? (
        // Si existen, mostramos el catálogo reutilizando ProductList.
        <ProductList
          titulo={titulo}
          id={categoria === "Merchandising" ? "merchandising" : "juegos"}
          productos={productosCategoria}
          agregarAlCarrito={agregarAlCarrito}
        />
      ) : (
        // Si no existen, mostramos un mensaje informativo.
        <section className="catalogo-sin-productos">
          <h2>{titulo}</h2>

          <p>Próximamente añadiremos productos a esta categoría.</p>
        </section>
      )}
    </div>
  );
}

// Permitimos importar esta página desde App.jsx.
export default CatalogPage;
