import { useState } from "react";
import { Link } from "react-router";
import { UserRoundPlus, Eye, EyeOff } from "lucide-react";

// Importamos los estilos exclusivos de la página.
import "./RegisterPage.css";

// Componente que muestra el formulario de registro.
function RegisterPage() {
  // Estados que almacenan las contraseñas introducidas.
  const [contrasena, setContrasena] = useState("");
  const [confirmarContrasena, setConfirmarContrasena] = useState("");

  // Estados que controlan la visibilidad de cada contraseña.
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);

  // Mensaje que aparecerá después de comprobar los datos.
  const [mensaje, setMensaje] = useState("");

  // Función que se ejecuta al enviar el formulario.
  function manejarRegistro(evento) {
    // Evitamos que el navegador recargue la página.
    evento.preventDefault();

    // Comprobamos que ambas contraseñas sean iguales.
    if (contrasena !== confirmarContrasena) {
      setMensaje("Las contraseñas no coinciden.");
      return;
    }

    // Los campos han pasado las comprobaciones básicas.
    // No creamos ni guardamos una cuenta real.
    setMensaje(
      "Datos comprobados correctamente. El registro estará disponible cuando implementemos el backend.",
    );
  }

  return (
    <section className="registro-pagina">
      <div className="registro-tarjeta">
        {/* Encabezado del formulario */}
        <div className="registro-encabezado">
          <UserRoundPlus size={42} aria-hidden="true" />

          <h1>Crear cuenta</h1>

          <p>Regístrate en Nexus Games</p>
        </div>

        {/* Formulario de registro */}
        <form onSubmit={manejarRegistro}>
          {/* Campo del nombre completo */}
          <div className="registro-campo">
            <label htmlFor="registro-nombre">Nombre y apellidos</label>

            <input
              type="text"
              id="registro-nombre"
              name="nombre"
              placeholder="Introduce tu nombre completo"
              autoComplete="name"
              required
            />
          </div>

          {/* Campo del correo electrónico */}
          <div className="registro-campo">
            <label htmlFor="registro-email">Correo electrónico</label>

            <input
              type="email"
              id="registro-email"
              name="email"
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              required
            />
          </div>

          {/* Campo de contraseña */}
          <div className="registro-campo">
            <label htmlFor="registro-password">Contraseña</label>

            <div className="registro-password-contenedor">
              {/* Cambiamos entre texto visible y oculto */}
              <input
                type={mostrarContrasena ? "text" : "password"}
                id="registro-password"
                name="password"
                placeholder="Mínimo 8 caracteres"
                autoComplete="new-password"
                minLength={8}
                value={contrasena}
                onChange={(evento) => {
                  setContrasena(evento.target.value);
                  setMensaje("");
                }}
                required
              />

              {/* Botón para mostrar u ocultar la contraseña */}
              <button
                type="button"
                className="registro-ver-password"
                onClick={() => setMostrarContrasena(!mostrarContrasena)}
                aria-label={
                  mostrarContrasena
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
              >
                {mostrarContrasena ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Campo de confirmación de contraseña */}
          <div className="registro-campo">
            <label htmlFor="registro-confirmar">Confirmar contraseña</label>

            <div className="registro-password-contenedor">
              <input
                type={mostrarConfirmacion ? "text" : "password"}
                id="registro-confirmar"
                name="confirmarPassword"
                placeholder="Repite tu contraseña"
                autoComplete="new-password"
                minLength={8}
                value={confirmarContrasena}
                onChange={(evento) => {
                  setConfirmarContrasena(evento.target.value);
                  setMensaje("");
                }}
                required
              />

              {/* Control independiente para mostrar la confirmación */}
              <button
                type="button"
                className="registro-ver-password"
                onClick={() => setMostrarConfirmacion(!mostrarConfirmacion)}
                aria-label={
                  mostrarConfirmacion
                    ? "Ocultar confirmación"
                    : "Mostrar confirmación"
                }
              >
                {mostrarConfirmacion ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Mensaje de validación del formulario */}
          {mensaje && (
            <p className="registro-mensaje" role="status">
              {mensaje}
            </p>
          )}

          {/* Ejecuta las comprobaciones sin registrar usuarios */}
          <button type="submit" className="registro-boton">
            Comprobar datos de registro
          </button>
        </form>

        {/* Enlace para usuarios que ya tienen cuenta */}
        <p className="registro-acceso">
          ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
        </p>
      </div>
    </section>
  );
}

export default RegisterPage;
