import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

// Importamos los componentes para animar los cambios de contenido.
import { AnimatePresence, motion } from "motion/react";

import "./ProfileSecurity.css";

function ProfileSecurity() {
  // Controlamos si estamos consultando o modificando.
  const [editando, setEditando] = useState(false);

  // Datos temporales del formulario.
  // No guardaremos ninguna contraseña.
  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");

  // Permite mostrar u ocultar los campos de contraseña.
  const [mostrarContrasenas, setMostrarContrasenas] = useState(false);

  // Mensajes de validación y confirmación.
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // Limpiamos los campos cuando termina una operación.
  function limpiarFormulario() {
    setContrasena("");
    setConfirmacion("");
    setMostrarContrasenas(false);
    setError("");
  }

  // Activamos el modo de edición.
  function activarEdicion() {
    limpiarFormulario();
    setMensaje("");
    setEditando(true);
  }

  // Validamos la información sin enviarla al servidor.
  function guardarCambios(evento) {
    evento.preventDefault();

    // Comprobamos la longitud mínima.
    if (contrasena.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    // Ambas contraseñas deben coincidir.
    if (contrasena !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    // En esta fase no existe una cuenta real.
    // Únicamente confirmamos que el formulario es válido.
    limpiarFormulario();
    setEditando(false);

    setMensaje(
      "Los datos son válidos. No se ha cambiado ninguna contraseña porque estamos en modo demostración.",
    );
  }

  // Cancelamos la edición y descartamos lo escrito.
  function cancelarEdicion() {
    limpiarFormulario();
    setMensaje("");
    setEditando(false);
  }

  return (
    <section className="perfil-seguridad">
      <h2>Seguridad de la cuenta</h2>

      {/* Animamos el cambio entre la información de seguridad
    y el formulario de modificación de contraseña. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={editando ? "edicion" : "consulta"}
          initial={{ opacity: 0, height: 0, y: -10 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -10 }}
          transition={{
            duration: 0.6,
            ease: "easeInOut",
          }}
          style={{ overflow: "hidden" }}
        >
          {/* MODO CONSULTA */}
          {!editando ? (
            <>
              <div className="perfil-seguridad-informacion">
                <LockKeyhole size={26} aria-hidden="true" />

                <div>
                  <h3>Contraseña</h3>
                  <p>
                    La gestión de contraseñas estará disponible cuando
                    implementemos la autenticación real.
                  </p>
                </div>
              </div>

              {/* Activamos el formulario de modificación */}
              <button
                type="button"
                className="perfil-seguridad-principal"
                onClick={activarEdicion}
              >
                Cambiar contraseña
              </button>
            </>
          ) : (
            /* MODO EDICIÓN */
            <form onSubmit={guardarCambios} autoComplete="off">
              <h3>Cambiar contraseña</h3>

              <p className="perfil-seguridad-aviso">
                Formulario de demostración. No introduzcas contraseñas reales.
              </p>

              {/* Nueva contraseña */}
              <div className="perfil-seguridad-campo">
                <label htmlFor="seguridad-contrasena">Nueva contraseña</label>

                <input
                  type={mostrarContrasenas ? "text" : "password"}
                  id="seguridad-contrasena"
                  value={contrasena}
                  onChange={(evento) => {
                    setContrasena(evento.target.value);
                    setError("");
                  }}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </div>

              {/* Confirmación de la nueva contraseña */}
              <div className="perfil-seguridad-campo">
                <label htmlFor="seguridad-confirmacion">
                  Confirmar contraseña
                </label>

                <input
                  type={mostrarContrasenas ? "text" : "password"}
                  id="seguridad-confirmacion"
                  value={confirmacion}
                  onChange={(evento) => {
                    setConfirmacion(evento.target.value);
                    setError("");
                  }}
                  autoComplete="new-password"
                  required
                />
              </div>

              {/* Botón para mostrar u ocultar las contraseñas */}
              <button
                type="button"
                className="perfil-seguridad-mostrar"
                onClick={() => setMostrarContrasenas((anterior) => !anterior)}
              >
                {mostrarContrasenas ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}

                {mostrarContrasenas
                  ? "Ocultar contraseñas"
                  : "Mostrar contraseñas"}
              </button>

              {/* Mensaje cuando las validaciones no se cumplen */}
              {error && (
                <p className="perfil-seguridad-error" role="alert">
                  {error}
                </p>
              )}

              {/* Acciones del formulario */}
              <div className="perfil-seguridad-acciones">
                <button type="submit" className="perfil-seguridad-principal">
                  Guardar cambios
                </button>

                <button
                  type="button"
                  className="perfil-seguridad-secundario"
                  onClick={cancelarEdicion}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {/* Cerramos el contenedor de la animación */}
        </motion.div>
      </AnimatePresence>

      {/* Confirmación al regresar al modo consulta */}
      {mensaje && (
        <p className="perfil-seguridad-mensaje" role="status">
          {mensaje}
        </p>
      )}
    </section>
  );
}

export default ProfileSecurity;
