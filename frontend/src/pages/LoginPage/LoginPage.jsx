// Importamos Link para navegar a otras páginas.
import { Link } from "react-router";

// Iconos para el formulario y para mostrar u ocultar la contraseña.
import { UserRound, Eye, EyeOff } from "lucide-react";

// Hook de React para controlar los nuevos elementos.
import { useState } from "react";
// Importamos los estilos de esta página.
import "./LoginPage.css";

// Página que muestra el formulario de inicio de sesión.
// Por ahora solo desarrollamos su interfaz visual.
function LoginPage() {
  // Controlamos si la contraseña se muestra en texto o permanece oculta.
  const [mostrarContrasena, setMostrarContrasena] = useState(false);

  // Recuperamos el correo si el usuario decidió recordarlo anteriormente.
  const [email, setEmail] = useState(
    () => localStorage.getItem("nexusGamesEmailRecordado") || "",
  );

  // Comprobamos si hay un correo guardado para marcar la casilla.
  const [recordarme, setRecordarme] = useState(
    () => localStorage.getItem("nexusGamesEmailRecordado") !== null,
  );

  // Actualizamos el correo al escribir.
  // Si está marcada la casilla, también actualizamos el valor guardado.
  function manejarCambioEmail(evento) {
    const nuevoEmail = evento.target.value;

    setEmail(nuevoEmail);

    if (recordarme) {
      localStorage.setItem("nexusGamesEmailRecordado", nuevoEmail);
    }
  }

  // Activamos o desactivamos el recuerdo del correo electrónico.
  function manejarRecordarme(evento) {
    const marcado = evento.target.checked;

    setRecordarme(marcado);

    if (marcado) {
      localStorage.setItem("nexusGamesEmailRecordado", email);
    } else {
      localStorage.removeItem("nexusGamesEmailRecordado");
    }
  }
  // Evitamos que el formulario recargue la página.
  // La autenticación real se implementará con el backend.
  function manejarLogin(evento) {
    evento.preventDefault();
  }

  return (
    <section className="login-pagina">
      <div className="login-tarjeta">
        {/* Encabezado de la página */}
        <div className="login-encabezado">
          <UserRound size={42} aria-hidden="true" />

          <h1>Iniciar sesión</h1>

          <p>Accede a tu cuenta de Nexus Games</p>
        </div>

        {/* Formulario de acceso */}
        <form onSubmit={manejarLogin}>
          {/* Campo de correo electrónico */}
          <div className="login-campo">
            <label htmlFor="login-email">Correo electrónico</label>

            <input
              // Su contenido depende del estado email.
              value={email}
              // Actualizamos el correo cuando el usuario escribe.
              onChange={manejarCambioEmail}
              type="email"
              id="login-email"
              name="email"
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              required
            />
          </div>

          {/* Campo completo de contraseña */}
          <div className="login-campo">
            <label htmlFor="login-password">Contraseña</label>

            {/* Contenedor que permite colocar el botón del ojo dentro del campo */}
            <div className="login-password-contenedor">
              {/* Cambiamos el tipo del input según el estado.
      password = caracteres ocultos.
      text = caracteres visibles. */}
              <input
                type={mostrarContrasena ? "text" : "password"}
                id="login-password"
                name="password"
                placeholder="Introduce tu contraseña"
                autoComplete="current-password"
                required
              />

              {/* Botón que alterna la visibilidad de la contraseña */}
              <button
                type="button"
                className="login-ver-password"
                onClick={() => setMostrarContrasena(!mostrarContrasena)}
                aria-label={
                  mostrarContrasena
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
                aria-pressed={mostrarContrasena}
              >
                {/* Mostramos el icono correspondiente al estado actual */}
                {mostrarContrasena ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          {/* Casilla para recordar el correo electrónico del usuario */}
          <label className="login-recordarme">
            <input
              type="checkbox"
              checked={recordarme}
              onChange={manejarRecordarme}
            />

            <span>Recuérdame</span>
          </label>

          {/* Aviso de funcionalidad pendiente */}
          <p className="login-aviso">
            El acceso a las cuentas estará disponible cuando implementemos el
            backend.
          </p>

          {/* Botón deshabilitado hasta implementar autenticación */}
          <button type="submit" className="login-boton" disabled>
            Iniciar sesión (próximamente)
          </button>
        </form>

        {/* Enlace para regresar a la portada */}
        <Link to="/" className="login-volver">
          Volver a la tienda
        </Link>

        {/* Enlace para usuarios que todavía no tienen una cuenta */}
        <p className="login-registro">
          ¿No tienes cuenta? <Link to="/registro">Regístrate</Link>
        </p>

        {/* Acceso temporal al perfil de usuario.
    Permite mostrar el frontend durante las revisiones
    sin necesidad de autenticarse realmente. */}
        <Link to="/perfil" style={{ color: "white" }}>
          Explorar perfil de demostración
        </Link>
      </div>
    </section>
  );
}

export default LoginPage;
