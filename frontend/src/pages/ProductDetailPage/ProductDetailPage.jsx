// Importamos herramientas para obtener el ID de la URL
// y navegar a otras páginas.
import { Link, useParams } from "react-router";

// Datos temporales de los productos.
import productos from "../../data/productos";

// Estilos de esta página.
import "./ProductDetailPage.css";

// Recibimos la función para añadir productos al carrito.
function ProductDetailPage({ agregarAlCarrito }) {
  // useParams permite obtener los parámetros de la URL.
  // En /producto/2, id tendrá el valor "2".
  const { id } = useParams();

  // Buscamos el producto cuyo identificador coincida
  // con el que aparece en la URL.
  //
  // Number(id) convierte el texto de la URL en un número.
  const producto = productos.find((item) => item.id === Number(id));

  // Si el producto no existe, mostramos un mensaje.
  // Así evitamos errores al consultar sus propiedades.
  if (!producto) {
    return (
      <section className="pagina-detalle">
        <h2>Producto no encontrado</h2>

        <Link to="/juegos-de-mesa">Volver al catálogo</Link>
      </section>
    );
  }

  // Formateamos el precio en euros.
  const precioFormateado = Number(producto.precio).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });

  return (
    <section className="pagina-detalle">
      {/* Contenedor principal del producto */}
      <div className="detalle-contenido">
        {/* Columna de la imagen */}
        <div className="detalle-imagen">
          <img src={producto.imagen} alt={producto.nombre} />
        </div>

        {/* Columna con los datos del producto */}
        <div className="detalle-informacion">
          <p className="detalle-categoria">{producto.categoria}</p>

          <h1>{producto.nombre}</h1>

          <p className="detalle-precio">{precioFormateado}</p>

          {/* Descripción almacenada en los datos del producto */}
          <p className="detalle-descripcion">
            {producto.descripcion ||
              "Próximamente añadiremos más información sobre este producto."}
          </p>

          {/* Reutilizamos la función existente del carrito */}
          <button
            type="button"
            className="boton-agregar"
            onClick={() => agregarAlCarrito(producto)}
          >
            Añadir al carrito
          </button>
          {/* Botón secundario para regresar al catálogo.
    Dependiendo de la categoría del producto,
    el usuario volverá a Juegos de mesa o Merchandising. */}
          <Link
            to={
              producto.categoria === "Merchandising"
                ? "/merchandising"
                : "/juegos-de-mesa"
            }
            className="detalle-volver"
          >
            Volver al catálogo
          </Link>
        </div>
      </div>
    </section>
  );
}

export default ProductDetailPage;
