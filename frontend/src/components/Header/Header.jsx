/* Cabecera compartida por App. Recibe el contador y las acciones del carrito y consulta la sesión para mostrar los accesos de cuenta. */

import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { UserRound, ShoppingCart, ShieldCheck } from "lucide-react";

import "./Header.css";

function Header({ cantidadCarrito, carritoAbierto, onToggleCarrito }) {
  const location = useLocation();

  // Guardamos la sesión comprobada por el backend.
  const [sesion, setSesion] = useState({
    ruta: null,
    usuario: null,
  });

  // Consultamos la sesión al cargar la web
  // y cuando cambiamos de página.
  // GET /api/auth/me utiliza la cookie. La respuesta determina qué enlaces de usuario se presentan al navegar.
  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarSesion() {
      try {
        const respuesta = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
          signal: controlador.signal,
        });

        if (!respuesta.ok) {
          throw new Error("No se pudo consultar la sesión.");
        }

        const datos = await respuesta.json();

        if (!controlador.signal.aborted) {
          setSesion({
            ruta: location.pathname,
            usuario: datos?.usuario || null,
          });
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error en sesión de cabecera:", error);

          setSesion({
            ruta: location.pathname,
            usuario: null,
          });
        }
      }
    }

    comprobarSesion();

    return () => controlador.abort();
  }, [location.pathname]);

  // Evitamos utilizar datos antiguos al cambiar de ruta.
  const usuario = sesion.ruta === location.pathname ? sesion.usuario : null;

  const esAdministrador = usuario?.rol === "admin";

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
        <Link to="/">Inicio</Link>
        <Link to="/juegos-de-mesa">Juegos de mesa</Link>
        <Link to="/merchandising">Merchandising</Link>
      </nav>

      <div className="acciones">
        {/* Perfil si hay sesión; login si no la hay */}
        <Link
          to={usuario ? "/perfil" : "/login"}
          className="icono-boton"
          aria-label={usuario ? "Mi cuenta" : "Iniciar sesión"}
          title={usuario ? "Mi cuenta" : "Iniciar sesión"}
        >
          <UserRound size={26} />
        </Link>

        {/* Carrito: conservamos su funcionamiento */}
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

        {/* Solo visible para administradores */}
        {esAdministrador && (
          <Link
            to="/admin"
            className="icono-boton"
            aria-label="Panel de administración"
            title="Administración"
          >
            <ShieldCheck size={26} />
          </Link>
        )}
      </div>
    </header>
  );
}

export default Header;
