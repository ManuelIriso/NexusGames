import { UserRound, ShoppingCart } from "lucide-react";
import "./Header.css";

function Header({ cantidadCarrito }) {
  return (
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

        <button type="button" className="icono-boton" aria-label="Ver carrito">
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
