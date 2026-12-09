/* Vista de cuenta protegida. Obtiene el usuario de la cookie y distribuye sus datos entre las secciones del perfil. */

import { Link, Navigate, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

import {
  CircleUserRound,
  UserRound,
  MapPin,
  Package,
  LockKeyhole,
} from "lucide-react";

import "./ProfilePage.css";

import ProfilePersonalData from "../../components/ProfilePersonalData/ProfilePersonalData";
import ProfileAddress from "../../components/ProfileAddress/ProfileAddress";
import ProfileOrders from "../../components/ProfileOrders/ProfileOrders";
import ProfileSecurity from "../../components/ProfileSecurity/ProfileSecurity";

function ProfilePage({ pedidosRecientes = [] }) {
  const navigate = useNavigate();

  // Apartado del perfil que está abierto.
  const [apartadoAbierto, setApartadoAbierto] = useState(null);

  // Datos reales del usuario autenticado.
  const [usuario, setUsuario] = useState(null);
  const [cargandoUsuario, setCargandoUsuario] = useState(true);
  const [errorUsuario, setErrorUsuario] = useState("");

  // Control del cierre de sesión.
  const [cerrandoSesion, setCerrandoSesion] = useState(false);
  const [errorSesion, setErrorSesion] = useState("");

  // Recuperamos el usuario desde nuestro backend.
  useEffect(() => {
    const controlador = new AbortController();

    async function cargarUsuario() {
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
          setUsuario(datos.usuario || null);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error al cargar usuario:", error);
          setErrorUsuario("No se pudieron recuperar los datos de tu cuenta.");
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargandoUsuario(false);
        }
      }
    }

    cargarUsuario();

    return () => controlador.abort();
  }, []);

  // Abre o cierra un apartado.
  // Cambia la sección visible del perfil.
  function alternarApartado(apartado) {
    setApartadoAbierto((actual) => (actual === apartado ? null : apartado));
  }

  // Cerramos la sesión en Express y MySQL.
  // POST /api/auth/logout solicita invalidar la sesión en MySQL y limpiar su cookie.
  async function cerrarSesion() {
    if (cerrandoSesion) return;

    setCerrandoSesion(true);
    setErrorSesion("");

    try {
      const respuesta = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!respuesta.ok) {
        throw new Error("No se pudo cerrar la sesión.");
      }

      // Evitamos la selección automática de Google.
      window.google?.accounts?.id?.disableAutoSelect?.();

      // Volvemos al login.
      navigate("/login", { replace: true });
    } catch (error) {
      setErrorSesion(error.message || "No se pudo cerrar la sesión.");
    } finally {
      setCerrandoSesion(false);
    }
  }

  // Esperamos a recibir los datos de MySQL.
  if (cargandoUsuario) {
    return (
      <section className="perfil-pagina">
        <p role="status">Cargando datos de tu cuenta...</p>
      </section>
    );
  }

  // Mostramos el error sin exponer datos personales.
  if (errorUsuario) {
    return (
      <section className="perfil-pagina">
        <p role="alert">{errorUsuario}</p>
        <Link to="/" className="perfil-volver">
          Volver a la tienda
        </Link>
      </section>
    );
  }

  // Sin usuario autenticado, no mostramos el perfil.
  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  return (
    <section className="perfil-pagina">
      {/* Encabezado del perfil */}
      <div className="perfil-encabezado">
        <CircleUserRound size={42} aria-hidden="true" />

        <div>
          <h1>Mi cuenta</h1>

          <p>Bienvenido a Nexus Games, {usuario.nombre}.</p>
        </div>
      </div>

      {/* Información real de la sesión */}
      <p className="perfil-aviso">
        Sesión iniciada como <strong>{usuario.email}</strong>.
      </p>

      {/* Tarjetas de navegación */}
      <div className="perfil-secciones">
        {/* Datos personales */}
        <button
          type="button"
          className={`perfil-tarjeta ${
            apartadoAbierto === "datos" ? "perfil-tarjeta-activa" : ""
          }`}
          onClick={() => alternarApartado("datos")}
          aria-expanded={apartadoAbierto === "datos"}
        >
          <UserRound size={26} aria-hidden="true" />
          <h2>Datos personales</h2>
        </button>

        {/* Direcciones */}
        <button
          type="button"
          className={`perfil-tarjeta ${
            apartadoAbierto === "direcciones" ? "perfil-tarjeta-activa" : ""
          }`}
          onClick={() => alternarApartado("direcciones")}
          aria-expanded={apartadoAbierto === "direcciones"}
        >
          <MapPin size={26} aria-hidden="true" />
          <h2>Mis direcciones</h2>
        </button>

        {/* Historial de pedidos */}
        <button
          type="button"
          className={`perfil-tarjeta ${
            apartadoAbierto === "pedidos" ? "perfil-tarjeta-activa" : ""
          }`}
          onClick={() => alternarApartado("pedidos")}
          aria-expanded={apartadoAbierto === "pedidos"}
        >
          <Package size={26} aria-hidden="true" />
          <h2>Mis pedidos</h2>
        </button>

        {/* Seguridad */}
        <button
          type="button"
          className={`perfil-tarjeta ${
            apartadoAbierto === "seguridad" ? "perfil-tarjeta-activa" : ""
          }`}
          onClick={() => alternarApartado("seguridad")}
          aria-expanded={apartadoAbierto === "seguridad"}
        >
          <LockKeyhole size={26} aria-hidden="true" />
          <h2>Seguridad</h2>
        </button>
      </div>

      {/* Transiciones de los apartados */}
      <AnimatePresence mode="wait" initial={false}>
        {apartadoAbierto && (
          <motion.div
            key={apartadoAbierto}
            className="perfil-detalle-datos"
            initial={{
              opacity: 0,
              height: 0,
              y: -10,
            }}
            animate={{
              opacity: 1,
              height: "auto",
              y: 0,
            }}
            exit={{
              opacity: 0,
              height: 0,
              y: -10,
            }}
            transition={{
              duration: 0.85,
              ease: "easeInOut",
            }}
            style={{ overflow: "hidden" }}
          >
            {/* Pasamos el usuario real a Datos personales */}
            {apartadoAbierto === "datos" && (
              <ProfilePersonalData
                usuario={usuario}
                onUsuarioActualizado={setUsuario}
              />
            )}

            {/* Direcciones */}
            {apartadoAbierto === "direcciones" && <ProfileAddress />}

            {/* Pedidos */}
            {apartadoAbierto === "pedidos" && (
              <ProfileOrders pedidosRecientes={pedidosRecientes} />
            )}

            {/* Seguridad */}
            {apartadoAbierto === "seguridad" && (
              <ProfileSecurity usuario={usuario} />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Acciones finales del perfil */}
      <div className="perfil-acciones-final">
        <Link to="/" className="perfil-volver">
          Volver a la tienda
        </Link>

        <div className="perfil-cerrar-sesion-contenedor">
          <button
            type="button"
            className="perfil-volver"
            onClick={cerrarSesion}
            disabled={cerrandoSesion}
          >
            {cerrandoSesion ? "Cerrando sesión..." : "Cerrar sesión"}
          </button>

          {errorSesion && <p role="alert">{errorSesion}</p>}
        </div>
      </div>
    </section>
  );
}

export default ProfilePage;
