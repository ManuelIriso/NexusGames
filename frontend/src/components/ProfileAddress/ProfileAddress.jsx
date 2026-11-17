import { useState } from "react";
import "./ProfileAddress.css";

// Permite animar el cambio entre el listado y el formulario.
import { AnimatePresence, motion } from "motion/react";

// Estructura vacía de una dirección.
const direccionVacia = {
  alias: "",
  destinatario: "",
  calle: "",
  codigoPostal: "",
  ciudad: "",
  provincia: "",
};

// Definimos los campos que tendrá nuestro formulario.
const camposDireccion = [
  {
    nombre: "alias",
    etiqueta: "Nombre de la dirección (Casa, Trabajo...)",
    tipo: "text",
  },
  { nombre: "destinatario", etiqueta: "Nombre del destinatario", tipo: "text" },
  { nombre: "calle", etiqueta: "Dirección y número", tipo: "text" },
  { nombre: "codigoPostal", etiqueta: "Código postal", tipo: "text" },
  { nombre: "ciudad", etiqueta: "Ciudad", tipo: "text" },
  { nombre: "provincia", etiqueta: "Provincia", tipo: "text" },
];

function ProfileAddresses() {
  // Dirección ficticia inicial para la demostración.
  const [direcciones, setDirecciones] = useState([
    {
      id: 1,
      alias: "Casa",
      destinatario: "Usuario Demostración",
      calle: "Calle Ejemplo, 12",
      codigoPostal: "41001",
      ciudad: "Sevilla",
      provincia: "Sevilla",
      predeterminada: true,
    },
  ]);

  // Controlamos si aparece el formulario.
  const [formularioAbierto, setFormularioAbierto] = useState(false);

  // null significa que estamos añadiendo una dirección nueva.
  // Si contiene un ID, estamos modificando una existente.
  const [idEditando, setIdEditando] = useState(null);

  // Datos temporales del formulario.
  const [borrador, setBorrador] = useState({ ...direccionVacia });

  // Mensajes informativos para el usuario.
  const [mensaje, setMensaje] = useState("");

  // Abrimos el formulario vacío para añadir una dirección.
  function nuevaDireccion() {
    setIdEditando(null);
    setBorrador({ ...direccionVacia });
    setMensaje("");
    setFormularioAbierto(true);
  }

  // Abrimos el formulario con los datos de la dirección seleccionada.
  function modificarDireccion(direccion) {
    const { alias, destinatario, calle, codigoPostal, ciudad, provincia } =
      direccion;

    setBorrador({
      alias,
      destinatario,
      calle,
      codigoPostal,
      ciudad,
      provincia,
    });

    setIdEditando(direccion.id);
    setMensaje("");
    setFormularioAbierto(true);
  }

  // Actualizamos el campo que el usuario está modificando.
  function manejarCambio(evento) {
    const { name, value } = evento.target;

    setBorrador((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  }

  // Guardamos la dirección en el estado de React.
  function guardarDireccion(evento) {
    evento.preventDefault();

    // Eliminamos los espacios sobrantes.
    const datosLimpios = Object.fromEntries(
      Object.entries(borrador).map(([clave, valor]) => [clave, valor.trim()]),
    );

    // No permitimos campos compuestos únicamente por espacios.
    if (Object.values(datosLimpios).some((valor) => valor === "")) {
      setMensaje("Debes completar todos los campos.");
      return;
    }

    // Comprobamos que el código postal tenga cinco dígitos.
    if (!/^\d{5}$/.test(datosLimpios.codigoPostal)) {
      setMensaje("El código postal debe contener cinco dígitos.");
      return;
    }

    if (idEditando !== null) {
      // MODIFICAR: actualizamos solamente la dirección seleccionada.
      setDirecciones((anteriores) =>
        anteriores.map((direccion) =>
          direccion.id === idEditando
            ? { ...direccion, ...datosLimpios }
            : direccion,
        ),
      );
    } else {
      // AÑADIR: creamos una dirección nueva.
      setDirecciones((anteriores) => {
        // Generamos un identificador para esta demostración.
        const nuevoId =
          Math.max(0, ...anteriores.map((direccion) => direccion.id)) + 1;

        return [
          ...anteriores,
          {
            id: nuevoId,
            ...datosLimpios,

            // Si es la primera dirección, será la predeterminada.
            predeterminada: anteriores.length === 0,
          },
        ];
      });
    }

    // Volvemos al listado después de guardar.
    setFormularioAbierto(false);
    setIdEditando(null);
    setMensaje(
      "Cambios aplicados en la demostración, sin guardar en el servidor.",
    );
  }

  // Descartamos los cambios realizados en el formulario.
  function cancelarFormulario() {
    setFormularioAbierto(false);
    setIdEditando(null);
    setMensaje("");
  }

  // Marcamos una dirección como predeterminada.
  function marcarPredeterminada(id) {
    setDirecciones((anteriores) =>
      anteriores.map((direccion) => ({
        ...direccion,
        predeterminada: direccion.id === id,
      })),
    );

    setMensaje("Dirección predeterminada actualizada en la demostración.");
  }

  // Eliminamos una dirección después de pedir confirmación.
  function eliminarDireccion(id) {
    const confirmar = window.confirm(
      "¿Seguro que quieres eliminar esta dirección?",
    );

    if (!confirmar) return;

    setDirecciones((anteriores) => {
      const restantes = anteriores.filter((direccion) => direccion.id !== id);

      // Si hemos eliminado la predeterminada,
      // elegimos la primera dirección que quede.
      if (
        restantes.length > 0 &&
        !restantes.some((direccion) => direccion.predeterminada)
      ) {
        return restantes.map((direccion, indice) => ({
          ...direccion,
          predeterminada: indice === 0,
        }));
      }

      return restantes;
    });

    setMensaje("Dirección eliminada de la demostración.");
  }

  return (
    <section className="perfil-direcciones">
      <h2>Mis direcciones</h2>

      {/* Animamos el cambio entre el listado de direcciones
    y el formulario para añadir o modificar una dirección. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={formularioAbierto ? "formulario" : "listado"}
          initial={{ opacity: 0, height: 0, y: -10 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -10 }}
          transition={{
            duration: 0.6,
            ease: "easeInOut",
          }}
          style={{ overflow: "hidden" }}
        >
          {/* MODO CONSULTA: mostramos el listado de direcciones */}
          {!formularioAbierto ? (
            <>
              {direcciones.length === 0 ? (
                <p className="perfil-direcciones-descripcion">
                  Todavía no tienes direcciones guardadas.
                </p>
              ) : (
                <div className="perfil-direcciones-lista">
                  {/* Creamos una tarjeta por cada dirección */}
                  {direcciones.map((direccion) => (
                    <article
                      key={direccion.id}
                      className="perfil-direcciones-tarjeta"
                    >
                      <div className="perfil-direcciones-cabecera">
                        <h3>{direccion.alias}</h3>

                        {direccion.predeterminada && (
                          <span className="perfil-direcciones-etiqueta">
                            Predeterminada
                          </span>
                        )}
                      </div>

                      <p>{direccion.destinatario}</p>
                      <p>{direccion.calle}</p>
                      <p>
                        {direccion.codigoPostal} {direccion.ciudad},{" "}
                        {direccion.provincia}
                      </p>

                      {/* Acciones de cada dirección */}
                      <div className="perfil-direcciones-acciones">
                        <button
                          type="button"
                          className="perfil-direcciones-secundario"
                          onClick={() => modificarDireccion(direccion)}
                        >
                          Modificar
                        </button>

                        <button
                          type="button"
                          className="perfil-direcciones-secundario"
                          onClick={() => marcarPredeterminada(direccion.id)}
                          disabled={direccion.predeterminada}
                        >
                          Hacer predeterminada
                        </button>

                        <button
                          type="button"
                          className="perfil-direcciones-eliminar"
                          onClick={() => eliminarDireccion(direccion.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Botón para añadir una dirección nueva */}
              <button
                type="button"
                className="perfil-direcciones-principal"
                onClick={nuevaDireccion}
              >
                + Añadir dirección
              </button>
            </>
          ) : (
            /* MODO EDICIÓN: sustituimos el listado por el formulario */
            <form
              className="perfil-direcciones-formulario"
              onSubmit={guardarDireccion}
            >
              <h3>
                {idEditando === null
                  ? "Añadir nueva dirección"
                  : "Modificar dirección"}
              </h3>

              {/* Generamos los campos del formulario */}
              {camposDireccion.map((campo) => (
                <div className="perfil-direcciones-campo" key={campo.nombre}>
                  <label htmlFor={`direccion-${campo.nombre}`}>
                    {campo.etiqueta}
                  </label>

                  <input
                    id={`direccion-${campo.nombre}`}
                    type={campo.tipo}
                    name={campo.nombre}
                    value={borrador[campo.nombre]}
                    onChange={manejarCambio}
                    required
                    pattern={
                      campo.nombre === "codigoPostal" ? "[0-9]{5}" : undefined
                    }
                    maxLength={campo.nombre === "codigoPostal" ? 5 : undefined}
                    inputMode={
                      campo.nombre === "codigoPostal" ? "numeric" : undefined
                    }
                  />
                </div>
              ))}

              {/* Guardar o descartar los cambios */}
              <div className="perfil-direcciones-acciones-formulario">
                <button type="submit" className="perfil-direcciones-principal">
                  Guardar dirección
                </button>

                <button
                  type="button"
                  className="perfil-direcciones-secundario"
                  onClick={cancelarFormulario}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {/* Cerramos el contenedor animado */}
        </motion.div>
      </AnimatePresence>
      {/* Mensaje de confirmación o validación */}
      {mensaje && (
        <p className="perfil-direcciones-mensaje" role="status">
          {mensaje}
        </p>
      )}
    </section>
  );
}

export default ProfileAddresses;
