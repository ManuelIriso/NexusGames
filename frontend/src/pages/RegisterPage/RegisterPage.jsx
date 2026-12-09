/* Alta de cuentas locales. El formulario comprueba los datos antes de enviarlos a authRoutes.js, que valida y protege la contraseña en el servidor. */

import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { UserRoundPlus, Eye, EyeOff } from "lucide-react";

import "./RegisterPage.css";

// Formulario de registro conectado al backend.
function RegisterPage() {
  const navigate = useNavigate();

  // Datos del nuevo usuario.
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [confirmarContrasena, setConfirmarContrasena] = useState("");

  // Control de visibilidad de las contraseñas.
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);

  // Control de mensajes y envío.
  const [mensaje, setMensaje] = useState("");
  const [registrando, setRegistrando] = useState(false);

  // Registrar una cuenta mediante Express.
  // POST /api/auth/registro recibe los datos de registro. React lee la respuesta para presentar el resultado del alta.
  async function manejarRegistro(evento) {
    evento.preventDefault();

    if (registrando) return;

    setMensaje("");

    // Validamos la coincidencia de contraseñas.
    if (contrasena !== confirmarContrasena) {
      setMensaje("Las contraseñas no coinciden.");
      return;
    }

    // Comprobación básica de longitud.
    if (contrasena.length < 8) {
      setMensaje("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    // Exigimos nombre y apellidos.
    if (nombreCompleto.trim().split(/\s+/).length < 2) {
      setMensaje("Introduce tu nombre y apellidos.");
      return;
    }

    setRegistrando(true);

    try {
      // Enviamos los datos al backend.
      const respuesta = await fetch("/api/auth/registro", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          nombreCompleto: nombreCompleto.trim(),
          email: email.trim(),
          password: contrasena,
        }),
      });

      const resultado = await respuesta.json().catch(() => null);

      // Comprobamos la respuesta de Express.
      if (!respuesta.ok || !resultado?.usuario) {
        throw new Error(resultado?.error || "No se pudo registrar la cuenta.");
      }

      // La cuenta se ha creado y el servidor
      // ha iniciado la sesión mediante una cookie.
      navigate("/perfil", { replace: true });
    } catch (error) {
      console.error("Error al registrar usuario:", error);

      setMensaje(error.message || "No se pudo conectar con el servidor.");
    } finally {
      setRegistrando(false);
    }
  }

  return (
    <section className="registro-pagina">
      <div className="registro-tarjeta">
        {/* Encabezado */}
        <div className="registro-encabezado">
          <UserRoundPlus size={42} aria-hidden="true" />

          <h1>Crear cuenta</h1>

          <p>Regístrate en Nexus Games</p>
        </div>

        {/* Formulario de registro */}
        <form onSubmit={manejarRegistro}>
          {/* Nombre y apellidos */}
          <div className="registro-campo">
            <label htmlFor="registro-nombre">Nombre y apellidos</label>

            <input
              type="text"
              id="registro-nombre"
              name="nombre"
              placeholder="Introduce tu nombre completo"
              autoComplete="name"
              value={nombreCompleto}
              onChange={(evento) => {
                setNombreCompleto(evento.target.value);
                setMensaje("");
              }}
              required
            />
          </div>

          {/* Correo electrónico */}
          <div className="registro-campo">
            <label htmlFor="registro-email">Correo electrónico</label>

            <input
              type="email"
              id="registro-email"
              name="email"
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              value={email}
              onChange={(evento) => {
                setEmail(evento.target.value);
                setMensaje("");
              }}
              required
            />
          </div>

          {/* Contraseña */}
          <div className="registro-campo">
            <label htmlFor="registro-password">Contraseña</label>

            <div className="registro-password-contenedor">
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

          {/* Confirmar contraseña */}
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

          {/* Mensajes de error */}
          {mensaje && (
            <p className="registro-mensaje" role="alert">
              {mensaje}
            </p>
          )}

          {/* Botón de registro */}
          <button
            type="submit"
            className="registro-boton"
            disabled={registrando}
          >
            {registrando ? "Creando cuenta..." : "Crear cuenta"}
          </button>
        </form>

        {/* Acceso para usuarios registrados */}
        <p className="registro-acceso">
          ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
        </p>
      </div>
    </section>
  );
}

export default RegisterPage;
