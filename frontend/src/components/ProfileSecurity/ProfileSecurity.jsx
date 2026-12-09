/* Cambio de contraseña desde una sesión activa. Los campos locales solo existen mientras se usa el formulario. */

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import "./ProfileSecurity.css";

function ProfileSecurity({ usuario }) {
  // Identificamos las cuentas creadas con Google.
  const esCuentaGoogle = usuario?.proveedor === "google";

  // Control del formulario.
  const [editando, setEditando] = useState(false);
  const [contrasenaActual, setContrasenaActual] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");

  // Mostrar u ocultar contraseñas.
  const [mostrarContrasenas, setMostrarContrasenas] = useState(false);

  // Estado del envío y mensajes.
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // Limpiamos los campos sensibles.
  function limpiarFormulario() {
    setContrasenaActual("");
    setContrasena("");
    setConfirmacion("");
    setMostrarContrasenas(false);
    setError("");
  }

  // Abrimos el formulario de cambio de contraseña.
  function activarEdicion() {
    if (esCuentaGoogle) return;

    limpiarFormulario();
    setMensaje("");
    setEditando(true);
  }

  // Guardamos la nueva contraseña en MySQL.
  // PATCH /api/auth/password envía la contraseña actual y la nueva. El servidor comprueba la primera y aplica el cambio de credenciales.
  async function guardarCambios(evento) {
    evento.preventDefault();

    if (guardando || esCuentaGoogle) return;

    setError("");
    setMensaje("");

    // Exigimos la contraseña actual.
    if (!contrasenaActual) {
      setError("Introduce tu contraseña actual.");
      return;
    }

    // Validamos la nueva contraseña.
    if (contrasena.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    if (new TextEncoder().encode(contrasena).length > 72) {
      setError("La contraseña es demasiado larga.");
      return;
    }

    if (contrasena !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    if (contrasenaActual === contrasena) {
      setError("La nueva contraseña debe ser diferente de la actual.");
      return;
    }

    setGuardando(true);

    try {
      // Enviamos la petición al backend.
      const respuesta = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          contrasenaActual,
          nuevaContrasena: contrasena,
        }),
      });

      const resultado = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(
          resultado?.error || "No se pudo cambiar la contraseña.",
        );
      }

      // La contraseña se ha actualizado en MySQL.
      limpiarFormulario();
      setEditando(false);

      setMensaje("Contraseña actualizada correctamente.");
    } catch (error) {
      console.error("Error al cambiar contraseña:", error);

      setError(error.message || "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  }

  // Cancelamos sin modificar la contraseña.
  function cancelarEdicion() {
    if (guardando) return;

    limpiarFormulario();
    setMensaje("");
    setEditando(false);
  }

  return (
    <section className="perfil-seguridad">
      <h2>Seguridad de la cuenta</h2>

      {/* Conservamos las animaciones existentes */}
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
          {!editando ? (
            <>
              {/* Información de seguridad */}
              <div className="perfil-seguridad-informacion">
                <LockKeyhole size={26} aria-hidden="true" />

                <div>
                  <h3>{esCuentaGoogle ? "Cuenta de Google" : "Contraseña"}</h3>

                  <p>
                    {esCuentaGoogle
                      ? "Has iniciado sesión mediante Google. La contraseña de esta cuenta se gestiona desde Google y no desde Nexus Games."
                      : "Puedes modificar tu contraseña para mantener protegida tu cuenta de Nexus Games."}
                  </p>
                </div>
              </div>

              {/* Solo los usuarios con contraseña local pueden cambiarla */}
              {!esCuentaGoogle && (
                <button
                  type="button"
                  className="perfil-seguridad-principal"
                  onClick={activarEdicion}
                >
                  Cambiar contraseña
                </button>
              )}
            </>
          ) : (
            /* Formulario de cambio de contraseña */
            <form onSubmit={guardarCambios} autoComplete="on">
              <h3>Cambiar contraseña</h3>

              <p className="perfil-seguridad-aviso">
                Introduce tu contraseña actual y elige una nueva de al menos 8
                caracteres.
              </p>

              {/* Contraseña actual */}
              <div className="perfil-seguridad-campo">
                <label htmlFor="seguridad-actual">Contraseña actual</label>

                <input
                  type={mostrarContrasenas ? "text" : "password"}
                  id="seguridad-actual"
                  value={contrasenaActual}
                  onChange={(evento) => {
                    setContrasenaActual(evento.target.value);
                    setError("");
                  }}
                  autoComplete="current-password"
                  required
                  disabled={guardando}
                />
              </div>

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
                  autoComplete="new-password"
                  minLength={8}
                  required
                  disabled={guardando}
                />
              </div>

              {/* Confirmación de contraseña */}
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
                  minLength={8}
                  required
                  disabled={guardando}
                />
              </div>

              {/* Mostrar u ocultar las contraseñas */}
              <button
                type="button"
                className="perfil-seguridad-mostrar"
                onClick={() => setMostrarContrasenas((anterior) => !anterior)}
                aria-pressed={mostrarContrasenas}
                disabled={guardando}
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

              {/* Mensajes de error */}
              {error && (
                <p className="perfil-seguridad-error" role="alert">
                  {error}
                </p>
              )}

              {/* Acciones del formulario */}
              <div className="perfil-seguridad-acciones">
                <button
                  type="submit"
                  className="perfil-seguridad-principal"
                  disabled={guardando}
                >
                  {guardando ? "Guardando..." : "Guardar cambios"}
                </button>

                <button
                  type="button"
                  className="perfil-seguridad-secundario"
                  onClick={cancelarEdicion}
                  disabled={guardando}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Confirmación del cambio */}
      {mensaje && (
        <p className="perfil-seguridad-mensaje" role="status">
          {mensaje}
        </p>
      )}
    </section>
  );
}

export default ProfileSecurity;
