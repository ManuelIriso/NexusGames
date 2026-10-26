import "./App.css";
import { UserRound, ShoppingCart } from "lucide-react";

const productos = [
  {
    id: 1,
    nombre: "Imperial Assault",
    precio: 39.95,
    categoria: "Juegos de mesa",
    imagen: "/productos/imperial-assault.jpg",
  },
  {
    id: 2,
    nombre: "Carcassonne",
    precio: 29.95,
    categoria: "Juegos de mesa",
    imagen: "/productos/carcassonne.jpg",
  },
  {
    id: 3,
    nombre: "Dixit",
    precio: 32.95,
    categoria: "Juegos de mesa",
    imagen: "/productos/dixit.jpg",
  },
];

function App() {
  return (
    <>
      <header>
        <h1>Nexus Games</h1>

        <nav>
          <a href="#inicio">Inicio</a>
          <a href="#juegos">Juegos de mesa</a>
          <a href="#merchandising">Merchandising</a>
        </nav>
        <div className="acciones">
          <button
            type="button"
            className="icono-boton"
            aria-label="Iniciar sesión"
          >
            <UserRound size={26} />
          </button>

          <button
            type="button"
            className="icono-boton"
            aria-label="Ver carrito"
          >
            <ShoppingCart size={26} />
          </button>
        </div>
      </header>

      <main id="inicio">
        <section className="hero">
          <h2>Tu próxima aventura comienza aquí</h2>

          <p>Descubre nuestra seleción de juegos de mesa y merchandising</p>
        </section>

        <section id="juegos" className="catalogo">
          <h2>Juegos de mesa destacados</h2>

          <div className="productos">
            {productos.map((producto) => (
              <article key={producto.id} className="producto">
                <img
                  src={producto.imagen}
                  alt={producto.nombre}
                  className="producto-imagen"
                />

                <h3>{producto.nombre}</h3>

                <p className="precio"> {producto.precio.toFixed(2)} €</p>

                <p className="categoria">Categoría: {producto.categoria}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer>
        <p> Nexus Games - Proyecto DAM 2026</p>
      </footer>
    </>
  );
}
export default App;
