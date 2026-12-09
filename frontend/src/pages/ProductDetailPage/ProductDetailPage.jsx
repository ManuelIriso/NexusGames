/* Resuelve la ficha solicitada usando el identificador de la ruta y los productos recibidos de App. La acción de compra se delega al carrito compartido. */

import { Link, useParams } from "react-router";
import { CircleCheck, CircleX } from "lucide-react";
import "./ProductDetailPage.css";

// Recibimos los productos cargados por App desde MySQL.
function ProductDetailPage({
  productos = [],
  cargandoProductos = false,
  errorProductos = "",
  agregarAlCarrito,
}) {
  // Obtenemos el ID del producto desde la URL.
  const { id } = useParams();

  // Mientras carga la API, mostramos un mensaje.
  if (cargandoProductos) {
    return (
      <section className="pagina-detalle">
        <p role="status">Cargando producto...</p>
      </section>
    );
  }

  // Mostramos un error si no se pudo consultar MySQL.
  if (errorProductos) {
    return (
      <section className="pagina-detalle">
        <p role="alert">{errorProductos}</p>
        <Link to="/">Volver a la tienda</Link>
      </section>
    );
  }

  // Buscamos el producto dentro de los datos recibidos.
  const producto = productos.find((item) => Number(item.id) === Number(id));

  // Comprobamos si el producto existe.
  if (!producto) {
    return (
      <section className="pagina-detalle">
        <h2>Producto no encontrado</h2>
        <Link to="/juegos-de-mesa">Volver al catálogo</Link>
      </section>
    );
  }

  // NUEVO: comprobamos si tiene existencias.
  const disponible = Number(producto.stock) > 0;

  // Formateamos su precio en euros.
  const precioFormateado = Number(producto.precio).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });

  return (
    <section className="pagina-detalle">
      {/* Contenedor principal del producto */}
      <div className="detalle-contenido">
        {/* Imagen */}
        <div className="detalle-imagen">
          <img src={producto.imagen} alt={producto.nombre} />
        </div>

        {/* Información */}
        <div className="detalle-informacion">
          <p className="detalle-categoria">{producto.categoria}</p>

          <h1>{producto.nombre}</h1>

          <p className="detalle-precio">{precioFormateado}</p>

          <p className="detalle-descripcion">
            {producto.descripcion ||
              "Próximamente añadiremos más información sobre este producto."}
          </p>

          {/* NUEVO: disponibilidad del producto */}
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

          {/* Carrito: deshabilitado si no hay existencias */}
          <button
            type="button"
            className="boton-agregar"
            onClick={() => agregarAlCarrito(producto)}
            disabled={!disponible}
          >
            {disponible ? "Añadir al carrito" : "No disponible"}
          </button>

          {/* Regresar al catálogo correspondiente */}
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
