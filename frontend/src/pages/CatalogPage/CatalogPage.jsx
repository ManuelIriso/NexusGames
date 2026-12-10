/* Presenta el catálogo que recibe de App. El estado local de búsqueda y ordenación determina qué productos se pasan a ProductList. */

// Componente reutilizable para mostrar las tarjetas de productos.
import ProductList from "../../components/ProductList/ProductList";

// Estilos exclusivos de la página de catálogo.
import "./CatalogPage.css";

// Importamos useState para almacenar el texto del buscador.
import { useState } from "react";

// Icono que utilizaremos para desplegar las opciones de ordenación.
import { SlidersHorizontal } from "lucide-react";

// Página utilizada para mostrar una categoría concreta.
// Recibimos la categoría, el título, los productos, los estados de carga y error
// y la función que añade productos al carrito.
function CatalogPage({
  categoria,
  titulo,
  productos,
  cargandoProductos,
  errorProductos,
  agregarAlCarrito,
}) {
  // Filtramos los productos según la categoría recibida.
  // filter() devuelve un nuevo array con los productos
  // que cumplen la condición, sin modificar el original.
  const productosCategoria = productos.filter(
    (producto) => producto.categoria === categoria,
  );

  // Estado que guarda el texto introducido en el buscador.
  // Inicialmente está vacío para mostrar todos los productos.
  const [busqueda, setBusqueda] = useState("");

  // Estado que almacena el criterio de ordenación del catálogo.
  // Inicialmente respetamos el orden en el que aparecen los productos.
  const [ordenPrecio, setOrdenPrecio] = useState("original");

  // Controla si el panel de ordenación está visible.
  // Inicialmente está cerrado.
  const [mostrarOrden, setMostrarOrden] = useState(false);

  // Filtramos los productos de la categoría por su nombre.
  // toLowerCase() evita distinguir entre mayúsculas y minúsculas.
  // trim() elimina espacios al principio y al final de la búsqueda.
  // includes() comprueba si el nombre contiene el texto introducido.
  const productosVisibles = productosCategoria.filter((producto) =>
    producto.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()),
  );

  // Creamos una copia del array de productos encontrados.
  // Usamos el operador spread (...) para no modificar el array original.
  const productosOrdenados = [...productosVisibles];

  // Si seleccionamos "menor", ordenamos de menor a mayor precio.
  if (ordenPrecio === "menor") {
    productosOrdenados.sort((a, b) => Number(a.precio) - Number(b.precio));
  }

  // Si seleccionamos "mayor", ordenamos de mayor a menor precio.
  if (ordenPrecio === "mayor") {
    productosOrdenados.sort((a, b) => Number(b.precio) - Number(a.precio));
  }

  // Si el valor es "original", no aplicamos ninguna ordenación.
  // Se conserva el orden que tienen los productos en el catálogo.

  // Distinguimos la espera y el fallo de una categoría realmente vacía.
  // Los estados del buscador se conservan mientras se actualiza el catálogo.
  if (cargandoProductos || errorProductos) {
    return (
      <div className="pagina-catalogo">
        <p role={cargandoProductos ? "status" : "alert"}>
          {cargandoProductos ? "Cargando productos..." : errorProductos}
        </p>
      </div>
    );
  }

  return (
    <div className="pagina-catalogo">
      {/* Mostramos el buscador solamente si la categoría tiene productos. */}
      {productosCategoria.length > 0 && (
        <div className="catalogo-buscador">
          {/* Etiqueta del buscador de productos */}
          <label htmlFor="buscar-producto">Buscar productos</label>

          {/* Agrupamos el campo de búsqueda y el botón de filtros */}
          <div className="catalogo-busqueda-fila">
            {/* Campo de búsqueda conectado con su estado */}
            <input
              type="search"
              id="buscar-producto"
              placeholder="Buscar por nombre..."
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
            />

            {/* Botón que abre o cierra las opciones de ordenación */}
            <button
              type="button"
              className="catalogo-boton-filtros"
              onClick={() => setMostrarOrden(!mostrarOrden)}
              aria-label="Mostrar u ocultar opciones de ordenación"
              aria-expanded={mostrarOrden}
              title="Ordenar productos"
            >
              <SlidersHorizontal size={22} aria-hidden="true" />
            </button>
          </div>

          {/* El panel solo aparece cuando mostrarOrden es true */}
          {mostrarOrden && (
            <div className="catalogo-panel-orden">
              <label htmlFor="ordenar-productos">Ordenar productos</label>

              {/* Selector conectado con el estado de ordenación */}
              <select
                id="ordenar-productos"
                value={ordenPrecio}
                onChange={(evento) => {
                  // Guardamos el criterio de ordenación seleccionado.
                  setOrdenPrecio(evento.target.value);

                  // Cerramos automáticamente el menú de ordenación.
                  setMostrarOrden(false);
                }}
              >
                <option value="original">Orden original</option>
                <option value="menor">Precio: menor a mayor</option>
                <option value="mayor">Precio: mayor a menor</option>
              </select>
            </div>
          )}
        </div>
      )}

      {productosCategoria.length > 0 ? (
        // Si la categoría contiene productos, comprobamos
        // si alguno coincide con el texto del buscador.
        productosVisibles.length > 0 ? (
          // Mostramos los productos encontrados reutilizando ProductList.
          <ProductList
            titulo={titulo}
            id={categoria === "Merchandising" ? "merchandising" : "juegos"}
            productos={productosOrdenados}
            agregarAlCarrito={agregarAlCarrito}
          />
        ) : (
          // Si no encontramos coincidencias, mostramos un mensaje.
          <p className="catalogo-sin-resultados">
            No se encontraron productos que coincidan con tu búsqueda.
          </p>
        )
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
