/* Edición de datos de cuenta. El componente recibe el usuario y devuelve al perfil el objeto actualizado tras guardar. */

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import "./ProfilePersonalData.css";

// Formulario de datos personales conectado con MySQL.
function ProfilePersonalData({ usuario, onUsuarioActualizado }) {
  // Datos temporales del formulario.
  const [borrador, setBorrador] = useState({
    nombre: usuario.nombre || "",
    apellidos: usuario.apellidos || "",
    telefono: usuario.telefono || "",
  });

  // Estado de la edición y los mensajes.
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // Activamos la edición con los datos reales.
  function activarEdicion() {
    setBorrador({
      nombre: usuario.nombre || "",
      apellidos: usuario.apellidos || "",
      telefono: usuario.telefono || "",
    });

    setMensaje("");
    setError("");
    setEditando(true);
  }

  // Actualizamos el campo que el usuario modifica.
  function manejarCambio(evento) {
    const { name, value } = evento.target;

    setBorrador((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  }

  // Guardamos los cambios en MySQL.
  // PATCH /api/auth/me envía los cambios y usa el usuario devuelto para actualizar la vista de perfil.
  async function guardarCambios(evento) {
    evento.preventDefault();

    if (guardando) return;

    setMensaje("");
    setError("");

    if (!borrador.nombre.trim() || !borrador.apellidos.trim()) {
      setError("El nombre y los apellidos no pueden estar vacíos.");
      return;
    }

    setGuardando(true);

    try {
      // Enviamos los datos al servidor Express.
      const respuesta = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          nombre: borrador.nombre.trim(),
          apellidos: borrador.apellidos.trim(),
          telefono: borrador.telefono.trim(),
        }),
      });

      const resultado = await respuesta.json().catch(() => null);

      if (!respuesta.ok || !resultado?.usuario) {
        throw new Error(
          resultado?.error || "No se pudieron guardar los cambios.",
        );
      }

      // Actualizamos el usuario del componente padre.
      // Esto también actualiza el saludo de Mi cuenta.
      onUsuarioActualizado(resultado.usuario);

      // Volvemos al modo consulta.
      setEditando(false);
      setMensaje("Datos personales guardados correctamente.");
    } catch (error) {
      console.error("Error al actualizar datos:", error);

      setError(error.message || "No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  }

  // Cancelamos la edición sin guardar.
  function cancelarEdicion() {
    if (guardando) return;

    setBorrador({
      nombre: usuario.nombre || "",
      apellidos: usuario.apellidos || "",
      telefono: usuario.telefono || "",
    });

    setEditando(false);
    setMensaje("");
    setError("");
  }

  return (
    <section className="perfil-datos-personales">
      <h2>Mis datos personales</h2>

      {/* Animación entre consulta y edición */}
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
              <div className="perfil-datos-lista">
                <div className="perfil-dato">
                  <span>Nombre</span>
                  <p>{usuario.nombre}</p>
                </div>

                <div className="perfil-dato">
                  <span>Apellidos</span>
                  <p>{usuario.apellidos}</p>
                </div>

                <div className="perfil-dato">
                  <span>Correo electrónico</span>
                  <p>{usuario.email}</p>
                </div>

                <div className="perfil-dato">
                  <span>Teléfono</span>
                  <p>{usuario.telefono || "No indicado"}</p>
                </div>
              </div>

              <button
                type="button"
                className="perfil-datos-boton"
                onClick={activarEdicion}
              >
                Modificar mis datos
              </button>
            </>
          ) : (
            /* MODO EDICIÓN */
            <form onSubmit={guardarCambios}>
              {/* Nombre */}
              <div className="perfil-datos-campo">
                <label htmlFor="perfil-nombre">Nombre</label>

                <input
                  type="text"
                  id="perfil-nombre"
                  name="nombre"
                  value={borrador.nombre}
                  onChange={manejarCambio}
                  autoComplete="given-name"
                  maxLength={100}
                  required
                />
              </div>

              {/* Apellidos */}
              <div className="perfil-datos-campo">
                <label htmlFor="perfil-apellidos">Apellidos</label>

                <input
                  type="text"
                  id="perfil-apellidos"
                  name="apellidos"
                  value={borrador.apellidos}
                  onChange={manejarCambio}
                  autoComplete="family-name"
                  maxLength={150}
                  required
                />
              </div>

              {/* Correo electrónico no editable */}
              <div className="perfil-datos-campo">
                <label htmlFor="perfil-email">Correo electrónico</label>

                <input
                  type="email"
                  id="perfil-email"
                  name="email"
                  value={usuario.email}
                  autoComplete="email"
                  readOnly
                  title="El correo de acceso no se puede modificar desde aquí"
                />
              </div>

              {/* Teléfono */}
              <div className="perfil-datos-campo">
                <label htmlFor="perfil-telefono">Teléfono</label>

                <input
                  type="tel"
                  id="perfil-telefono"
                  name="telefono"
                  value={borrador.telefono}
                  onChange={manejarCambio}
                  autoComplete="tel"
                  maxLength={20}
                />
              </div>

              {/* Acciones del formulario */}
              <div className="perfil-datos-acciones">
                <button
                  type="submit"
                  className="perfil-datos-boton"
                  disabled={guardando}
                >
                  {guardando ? "Guardando..." : "Guardar cambios"}
                </button>

                <button
                  type="button"
                  className="perfil-datos-cancelar"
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

      {/* Mensajes de confirmación o error */}
      {mensaje && (
        <p className="perfil-datos-mensaje" role="status">
          {mensaje}
        </p>
      )}

      {error && (
        <p className="perfil-datos-mensaje" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export default ProfilePersonalData;
