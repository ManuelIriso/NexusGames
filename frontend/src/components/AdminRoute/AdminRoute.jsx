/* Control de navegación al panel. Consulta GET /api/auth/me y usa el rol de la respuesta para decidir si muestra los hijos. Los routers administrativos comprueban el rol en el servidor. */

import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";

function AdminRoute({ children }) {
  const [estado, setEstado] = useState({
    cargando: true,
    usuario: null,
    error: "",
  });

  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarAdministrador() {
      try {
        const respuesta = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
          signal: controlador.signal,
        });

        if (!respuesta.ok) {
          throw new Error("No se pudieron comprobar los permisos.");
        }

        const datos = await respuesta.json();

        if (!controlador.signal.aborted) {
          setEstado({
            cargando: false,
            usuario: datos?.usuario || null,
            error: "",
          });
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error al verificar administrador:", error);

          setEstado({
            cargando: false,
            usuario: null,
            error:
              "No se pudieron comprobar tus permisos. " +
              "Recarga la página para intentarlo de nuevo.",
          });
        }
      }
    }

    comprobarAdministrador();

    return () => controlador.abort();
  }, []);

  if (estado.cargando) {
    return <p role="status">Comprobando permisos de administrador...</p>;
  }

  if (estado.error) {
    return <p role="alert">{estado.error}</p>;
  }

  // Si no hay sesión, volvemos al login.
  if (!estado.usuario) {
    return <Navigate to="/login" replace />;
  }

  // Un cliente no puede acceder al panel.
  if (estado.usuario.rol !== "admin") {
    return (
      <section className="admin-acceso-denegado">
        <h2>Acceso restringido</h2>

        <p>
          Tu cuenta no tiene permisos de administrador para acceder a esta
          sección.
        </p>

        <Link to="/">Volver a la tienda</Link>
      </section>
    );
  }

  return children;
}

export default AdminRoute;
