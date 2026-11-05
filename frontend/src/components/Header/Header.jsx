import { UserRound, ShoppingCart } from "lucide-react";
import "./Header.css";
// Link permite navegar entre páginas sin recargar toda la aplicación.
import { Link } from "react-router";

function Header({ cantidadCarrito, carritoAbierto, onToggleCarrito }) {
  return (
    <header>
      <h1>
        <img
          src="/nexus-games-logo.png"
          alt="Nexus Games"
          className="logo-nexus"
        />
      </h1>

      <nav>
        {/* Navegación principal de la tienda */}
        <Link to="/">Inicio</Link>

        <Link to="/juegos-de-mesa">Juegos de mesa</Link>

        <Link to="/merchandising">Merchandising</Link>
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
          aria-expanded={carritoAbierto}
          aria-controls="panel-carrito"
          onClick={onToggleCarrito}
        >
          <ShoppingCart size={26} />

          {cantidadCarrito > 0 && (
            <span className="contador-carrito">{cantidadCarrito}</span>
          )}
        </button>
      </div>
    </header>
  );
}

export default Header;
