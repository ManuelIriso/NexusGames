/* Protección de rutas de cuenta en React. GET /api/auth/me determina si se pueden renderizar los hijos o si se redirige al acceso. */

import { useEffect, useState } from "react";
import { Navigate } from "react-router";

// Comprueba que exista una sesión válida antes de
// permitir el acceso a una página protegida.
function ProtectedRoute({ children }) {
  const [estado, setEstado] = useState("cargando");

  useEffect(() => {
    const controlador = new AbortController();

    async function comprobarSesion() {
      try {
        const respuesta = await fetch("/api/auth/me", {
          credentials: "same-origin",
          signal: controlador.signal,
        });

        if (!respuesta.ok) {
          throw new Error("No se pudo comprobar la sesión.");
        }

        const datos = await respuesta.json();

        if (!controlador.signal.aborted) {
          setEstado(datos?.usuario ? "autenticado" : "invitado");
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error comprobando sesión:", error);
          setEstado("error");
        }
      }
    }

    comprobarSesion();

    return () => controlador.abort();
  }, []);

  // Evitamos mostrar el perfil mientras comprobamos.
  if (estado === "cargando") {
    return (
      <p role="status" style={{ textAlign: "center", padding: "30px" }}>
        Comprobando sesión...
      </p>
    );
  }

  // No mostramos información privada si falla el servidor.
  if (estado === "error") {
    return (
      <p role="alert" style={{ textAlign: "center", padding: "30px" }}>
        No se pudo comprobar tu sesión. Comprueba la conexión con el servidor y
        actualiza la página.
      </p>
    );
  }

  // Sin sesión, redirigimos a la pantalla de acceso.
  if (estado === "invitado") {
    return <Navigate to="/login" replace />;
  }

  // Usuario autenticado: mostramos la página solicitada.
  return children;
}

export default ProtectedRoute;
