import { useState } from "react";
import "./ProfilePersonalData.css";

// Permite animar el cambio entre consulta y edición.
import { AnimatePresence, motion } from "motion/react";

function ProfilePersonalData() {
  // Datos ficticios para probar el perfil sin backend.
  const [datos, setDatos] = useState({
    nombre: "Usuario",
    apellidos: "Demostración",
    email: "demo@nexusgames.test",
    telefono: "",
  });

  // Copia temporal que utilizaremos durante la edición.
  const [borrador, setBorrador] = useState(datos);

  // Controla si estamos consultando o modificando los datos.
  const [editando, setEditando] = useState(false);

  // Mensaje informativo después de guardar.
  const [mensaje, setMensaje] = useState("");

  // Activamos el modo edición con los datos actuales.
  function activarEdicion() {
    setBorrador({ ...datos });
    setMensaje("");
    setEditando(true);
  }

  // Actualizamos solamente el campo que se está escribiendo.
  function manejarCambio(evento) {
    const { name, value } = evento.target;

    setBorrador((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  }

  // Comprobamos los datos y actualizamos la vista.
  function guardarCambios(evento) {
    evento.preventDefault();

    // Evitamos nombres y apellidos compuestos solo por espacios.
    if (!borrador.nombre.trim() || !borrador.apellidos.trim()) {
      setMensaje("El nombre y los apellidos no pueden estar vacíos.");
      return;
    }

    // Guardamos los cambios únicamente en el estado de React.
    setDatos({
      ...borrador,
      nombre: borrador.nombre.trim(),
      apellidos: borrador.apellidos.trim(),
      email: borrador.email.trim(),
    });

    setEditando(false);
    setMensaje(
      "Cambios aplicados en la demostración. No se han guardado en el servidor.",
    );
  }

  // Descartamos las modificaciones y volvemos al modo consulta.
  function cancelarEdicion() {
    setBorrador({ ...datos });
    setEditando(false);
    setMensaje("");
  }

  return (
    <section className="perfil-datos-personales">
      <h2>Mis datos personales</h2>

      {/* Animamos el cambio entre consultar y modificar los datos */}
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
          {/* MODO CONSULTA: mostramos los datos sin permitir editarlos */}
          {!editando ? (
            <>
              <div className="perfil-datos-lista">
                <div className="perfil-dato">
                  <span>Nombre</span>
                  <p>{datos.nombre}</p>
                </div>

                <div className="perfil-dato">
                  <span>Apellidos</span>
                  <p>{datos.apellidos}</p>
                </div>

                <div className="perfil-dato">
                  <span>Correo electrónico</span>
                  <p>{datos.email}</p>
                </div>

                <div className="perfil-dato">
                  <span>Teléfono</span>
                  <p>{datos.telefono || "No indicado"}</p>
                </div>
              </div>

              {/* Botón que permite comenzar a modificar los datos */}
              <button
                type="button"
                className="perfil-datos-boton"
                onClick={activarEdicion}
              >
                Modificar mis datos
              </button>
            </>
          ) : (
            /* MODO EDICIÓN: mostramos el formulario */
            <form onSubmit={guardarCambios}>
              <div className="perfil-datos-campo">
                <label htmlFor="perfil-nombre">Nombre</label>
                <input
                  type="text"
                  id="perfil-nombre"
                  name="nombre"
                  value={borrador.nombre}
                  onChange={manejarCambio}
                  autoComplete="given-name"
                  required
                />
              </div>

              <div className="perfil-datos-campo">
                <label htmlFor="perfil-apellidos">Apellidos</label>
                <input
                  type="text"
                  id="perfil-apellidos"
                  name="apellidos"
                  value={borrador.apellidos}
                  onChange={manejarCambio}
                  autoComplete="family-name"
                  required
                />
              </div>

              <div className="perfil-datos-campo">
                <label htmlFor="perfil-email">Correo electrónico</label>
                <input
                  type="email"
                  id="perfil-email"
                  name="email"
                  value={borrador.email}
                  onChange={manejarCambio}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="perfil-datos-campo">
                <label htmlFor="perfil-telefono">Teléfono</label>
                <input
                  type="tel"
                  id="perfil-telefono"
                  name="telefono"
                  value={borrador.telefono}
                  onChange={manejarCambio}
                  autoComplete="tel"
                />
              </div>

              {/* Acciones disponibles durante la edición */}
              <div className="perfil-datos-acciones">
                <button type="submit" className="perfil-datos-boton">
                  Guardar cambios
                </button>

                <button
                  type="button"
                  className="perfil-datos-cancelar"
                  onClick={cancelarEdicion}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {/* Cerramos el contenedor animado */}
        </motion.div>
      </AnimatePresence>

      {/* Mensaje después de guardar o detectar un problema */}
      {mensaje && (
        <p className="perfil-datos-mensaje" role="status">
          {mensaje}
        </p>
      )}
    </section>
  );
}

export default ProfilePersonalData;
