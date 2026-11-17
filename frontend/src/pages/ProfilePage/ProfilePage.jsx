import { Link } from "react-router";
// Componentes para animar los apartados del perfil.
import { AnimatePresence, motion } from "motion/react";

// Importamos los iconos del área de usuario.
import {
  CircleUserRound,
  UserRound,
  MapPin,
  Package,
  LockKeyhole,
} from "lucide-react";

// Estilos exclusivos de la página.
import "./ProfilePage.css";

// Hook para controlar la apertura del apartado.
import { useState } from "react";

// Componente reutilizable de los datos personales.
import ProfilePersonalData from "../../components/ProfilePersonalData/ProfilePersonalData";

// Componente para gestionar las direcciones del usuario.
import ProfileAddress from "../../components/ProfileAddress/ProfileAddress";

// Componente que muestra el historial de pedidos del usuario.
import ProfileOrders from "../../components/ProfileOrders/ProfileOrders";

// Componente para gestionar la seguridad del perfil.
import ProfileSecurity from "../../components/ProfileSecurity/ProfileSecurity";

// Página principal del área personal.
// Por ahora mostramos su estructura visual sin datos reales.
function ProfilePage({ pedidosRecientes = [] }) {
  // Identifica el apartado seleccionado.
  // null indica que no hay ninguno abierto.
  const [apartadoAbierto, setApartadoAbierto] = useState(null);

  // Abre un apartado o lo cierra si ya estaba seleccionado.
  function alternarApartado(apartado) {
    setApartadoAbierto((actual) => (actual === apartado ? null : apartado));
  }

  return (
    <section className="perfil-pagina">
      {/* Encabezado del área personal */}
      <div className="perfil-encabezado">
        <CircleUserRound size={42} aria-hidden="true" />

        <div>
          <h1>Mi cuenta</h1>
          <p>Gestiona tu información personal en Nexus Games.</p>
        </div>
      </div>

      {/* Aviso de que todavía no existe autenticación real */}
      <p className="perfil-aviso">
        Vista de demostración. Las cuentas de usuario estarán disponibles cuando
        implementemos el backend.
      </p>

      {/* Contenedor de los diferentes apartados del perfil */}

      <div className="perfil-secciones">
        {/* Botón de datos personales */}
        <button
          type="button"
          className={`perfil-tarjeta ${apartadoAbierto === "datos" ? "perfil-tarjeta-activa" : ""}`}
          onClick={() => alternarApartado("datos")}
          aria-expanded={apartadoAbierto === "datos"}
        >
          <UserRound size={26} aria-hidden="true" />
          <h2>Datos personales</h2>
        </button>

        {/* Botón de direcciones */}
        <button
          type="button"
          className={`perfil-tarjeta ${apartadoAbierto === "direcciones" ? "perfil-tarjeta-activa" : ""}`}
          onClick={() => alternarApartado("direcciones")}
          aria-expanded={apartadoAbierto === "direcciones"}
        >
          <MapPin size={26} aria-hidden="true" />
          <h2>Mis direcciones</h2>
        </button>

        {/* Botón del historial de pedidos */}
        <button
          type="button"
          className={`perfil-tarjeta ${apartadoAbierto === "pedidos" ? "perfil-tarjeta-activa" : ""}`}
          onClick={() => alternarApartado("pedidos")}
          aria-expanded={apartadoAbierto === "pedidos"}
        >
          <Package size={26} aria-hidden="true" />
          <h2>Mis pedidos</h2>
        </button>

        {/* Botón de seguridad de la cuenta */}
        <button
          type="button"
          className={`perfil-tarjeta ${apartadoAbierto === "seguridad" ? "perfil-tarjeta-activa" : ""}`}
          onClick={() => alternarApartado("seguridad")}
          aria-expanded={apartadoAbierto === "seguridad"}
        >
          <LockKeyhole size={26} aria-hidden="true" />
          <h2>Seguridad</h2>
        </button>
      </div>

      {/* Controlamos la entrada y salida animada de los apartados */}
      <AnimatePresence mode="wait" initial={false}>
        {/* Mostramos el contenido solamente si hay un apartado abierto */}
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
            {/* Apartado de datos personales */}
            {apartadoAbierto === "datos" && <ProfilePersonalData />}

            {/* Apartado de direcciones */}
            {apartadoAbierto === "direcciones" && <ProfileAddress />}

            {/* Apartado del historial de pedidos */}
            {apartadoAbierto === "pedidos" && (
              <ProfileOrders pedidosRecientes={pedidosRecientes} />
            )}

            {/* Apartado de seguridad */}
            {apartadoAbierto === "seguridad" && <ProfileSecurity />}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Enlace para regresar a la portada */}
      <Link to="/" className="perfil-volver">
        Volver a la tienda
      </Link>
    </section>
  );
}

export default ProfilePage;
