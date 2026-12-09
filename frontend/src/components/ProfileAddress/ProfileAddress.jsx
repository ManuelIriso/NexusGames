/* Libreta de direcciones del perfil. Mantiene el formulario y el listado que también consume CheckoutPage a través de direccionesRoutes.js. */

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import "./ProfileAddress.css";

// Estructura vacía de una dirección.
const direccionVacia = {
  alias: "",
  destinatario: "",
  calle: "",
  codigoPostal: "",
  ciudad: "",
  provincia: "",
};

// Campos que forman nuestro formulario.
const camposDireccion = [
  {
    nombre: "alias",
    etiqueta: "Nombre de la dirección (Casa, Trabajo...)",
    tipo: "text",
    maximo: 100,
  },
  {
    nombre: "destinatario",
    etiqueta: "Nombre del destinatario",
    tipo: "text",
    maximo: 150,
  },
  {
    nombre: "calle",
    etiqueta: "Dirección y número",
    tipo: "text",
    maximo: 255,
  },
  {
    nombre: "codigoPostal",
    etiqueta: "Código postal",
    tipo: "text",
    maximo: 5,
  },
  {
    nombre: "ciudad",
    etiqueta: "Ciudad",
    tipo: "text",
    maximo: 100,
  },
  {
    nombre: "provincia",
    etiqueta: "Provincia",
    tipo: "text",
    maximo: 100,
  },
];

function ProfileAddresses() {
  // Direcciones reales recuperadas desde MySQL.
  const [direcciones, setDirecciones] = useState([]);

  // Control de carga del listado.
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");

  // Controlamos si aparece el formulario.
  const [formularioAbierto, setFormularioAbierto] = useState(false);

  // null indica que estamos añadiendo una dirección.
  // Un ID indica que estamos modificando una existente.
  const [idEditando, setIdEditando] = useState(null);

  // Datos temporales del formulario.
  const [borrador, setBorrador] = useState({ ...direccionVacia });

  // Control de operaciones con el servidor.
  const [ocupado, setOcupado] = useState(false);

  // Mensajes de confirmación y error.
  const [mensaje, setMensaje] = useState("");
  const [mensajeError, setMensajeError] = useState(false);

  // ==================================================
  // RECUPERAR LAS DIRECCIONES DE MYSQL
  // ==================================================

  const cargarDirecciones = useCallback(async (signal) => {
    const respuesta = await fetch("/api/direcciones", {
      credentials: "same-origin",
      signal,
    });

    const datos = await respuesta.json().catch(() => null);

    if (!respuesta.ok) {
      throw new Error(
        datos?.error || "No se pudieron recuperar las direcciones.",
      );
    }

    if (!Array.isArray(datos)) {
      throw new Error(
        "El servidor ha devuelto un listado de direcciones no válido.",
      );
    }

    if (!signal?.aborted) {
      setDirecciones(datos);
    }
  }, []);

  // Consultamos MySQL al abrir el apartado.
  useEffect(() => {
    const controlador = new AbortController();

    // Cargamos las direcciones de forma asíncrona.
    async function cargarAlEntrar() {
      try {
        const respuesta = await fetch("/api/direcciones", {
          credentials: "same-origin",
          signal: controlador.signal,
        });

        const datos = await respuesta.json().catch(() => null);

        if (!respuesta.ok) {
          throw new Error(
            datos?.error || "No se pudieron recuperar las direcciones.",
          );
        }

        if (!Array.isArray(datos)) {
          throw new Error("El servidor ha devuelto un listado no válido.");
        }

        // Actualizamos el estado cuando termina la petición.
        if (!controlador.signal.aborted) {
          setDirecciones(datos);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          console.error("Error al cargar direcciones:", error);
          setErrorCarga(error.message);
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    cargarAlEntrar();

    // Cancelamos la petición al cerrar el componente.
    return () => controlador.abort();
  }, []);

  // ==================================================
  // FUNCIÓN COMPARTIDA PARA COMUNICARNOS CON EXPRESS
  // ==================================================

  // Centraliza los cambios de direcciones con cookie y cuerpo JSON cuando hay datos. Convierte el fallo HTTP en un error de la operación.
  async function solicitarAPI(ruta, metodo, datos) {
    const opciones = {
      method: metodo,
      credentials: "same-origin",
    };

    if (datos !== undefined) {
      opciones.headers = {
        "Content-Type": "application/json",
      };

      opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(ruta, opciones);
    const resultado = await respuesta.json().catch(() => null);

    if (!respuesta.ok) {
      throw new Error(resultado?.error || "No se pudo completar la operación.");
    }

    return resultado;
  }

  // ==================================================
  // ABRIR FORMULARIO DE NUEVA DIRECCIÓN
  // ==================================================

  function nuevaDireccion() {
    if (ocupado) return;

    setIdEditando(null);
    setBorrador({ ...direccionVacia });
    setMensaje("");
    setMensajeError(false);
    setFormularioAbierto(true);
  }

  // ==================================================
  // ABRIR FORMULARIO DE MODIFICACIÓN
  // ==================================================

  function modificarDireccion(direccion) {
    if (ocupado) return;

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
    setMensajeError(false);
    setFormularioAbierto(true);
  }

  // Actualizamos el campo que está escribiendo el usuario.
  function manejarCambio(evento) {
    const { name, value } = evento.target;

    setBorrador((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  }

  // ==================================================
  // GUARDAR UNA DIRECCIÓN EN MYSQL
  // ==================================================

  // Envía POST para un alta o PUT al identificador editado. El listado se sincroniza después de guardar.
  async function guardarDireccion(evento) {
    evento.preventDefault();

    if (ocupado) return;

    setMensaje("");
    setMensajeError(false);

    // Eliminamos espacios innecesarios.
    const datosLimpios = Object.fromEntries(
      Object.entries(borrador).map(([clave, valor]) => [clave, valor.trim()]),
    );

    // Validamos los campos obligatorios.
    if (Object.values(datosLimpios).some((valor) => valor === "")) {
      setMensaje("Debes completar todos los campos.");
      setMensajeError(true);
      return;
    }

    // Validamos el código postal español.
    if (!/^\d{5}$/.test(datosLimpios.codigoPostal)) {
      setMensaje("El código postal debe contener cinco dígitos.");
      setMensajeError(true);
      return;
    }

    setOcupado(true);

    try {
      if (idEditando !== null) {
        // MODIFICAR una dirección ya existente.
        await solicitarAPI(
          `/api/direcciones/${idEditando}`,
          "PUT",
          datosLimpios,
        );
      } else {
        // AÑADIR una dirección nueva.
        await solicitarAPI("/api/direcciones", "POST", datosLimpios);
      }

      // Recuperamos el listado actualizado desde MySQL.
      await cargarDirecciones();

      // Regresamos al listado.
      setFormularioAbierto(false);
      setIdEditando(null);
      setBorrador({ ...direccionVacia });

      setMensaje(
        idEditando !== null
          ? "Dirección modificada correctamente."
          : "Dirección guardada correctamente.",
      );
      setMensajeError(false);
    } catch (error) {
      console.error("Error al guardar dirección:", error);

      setMensaje(error.message);
      setMensajeError(true);
    } finally {
      setOcupado(false);
    }
  }

  // Descartamos los cambios del formulario.
  function cancelarFormulario() {
    if (ocupado) return;

    setFormularioAbierto(false);
    setIdEditando(null);
    setBorrador({ ...direccionVacia });
    setMensaje("");
    setMensajeError(false);
  }

  // ==================================================
  // ESTABLECER DIRECCIÓN PREDETERMINADA
  // ==================================================

  // PATCH solicita al servidor cambiar la dirección principal del usuario.
  async function marcarPredeterminada(id) {
    if (ocupado) return;

    setOcupado(true);
    setMensaje("");
    setMensajeError(false);

    try {
      await solicitarAPI(`/api/direcciones/${id}/predeterminada`, "PATCH");

      // Actualizamos el listado con los datos del servidor.
      await cargarDirecciones();

      setMensaje("Dirección predeterminada actualizada.");
    } catch (error) {
      console.error("Error al cambiar dirección:", error);

      setMensaje(error.message);
      setMensajeError(true);
    } finally {
      setOcupado(false);
    }
  }

  // ==================================================
  // ELIMINAR UNA DIRECCIÓN
  // ==================================================

  // DELETE envía el identificador y deja que el servidor gestione si hace falta una nueva dirección principal.
  async function eliminarDireccion(id) {
    if (ocupado) return;

    // Pedimos confirmación antes de eliminar.
    const confirmar = window.confirm(
      "¿Seguro que quieres eliminar esta dirección?",
    );

    if (!confirmar) return;

    setOcupado(true);
    setMensaje("");
    setMensajeError(false);

    try {
      await solicitarAPI(`/api/direcciones/${id}`, "DELETE");

      // MySQL también gestiona la nueva predeterminada
      // cuando eliminamos la dirección principal.
      await cargarDirecciones();

      setMensaje("Dirección eliminada correctamente.");
    } catch (error) {
      console.error("Error al eliminar dirección:", error);

      setMensaje(error.message);
      setMensajeError(true);
    } finally {
      setOcupado(false);
    }
  }

  // ==================================================
  // INTERFAZ DEL COMPONENTE
  // ==================================================

  return (
    <section className="perfil-direcciones">
      <h2>Mis direcciones</h2>

      {/* Estado inicial de carga */}
      {cargando && (
        <p className="perfil-direcciones-descripcion" role="status">
          Cargando tus direcciones...
        </p>
      )}

      {/* Error al recuperar las direcciones */}
      {!cargando && errorCarga && (
        <p className="perfil-direcciones-mensaje" role="alert">
          {errorCarga}
        </p>
      )}

      {/* Solo mostramos el contenido si la carga ha terminado */}
      {!cargando && !errorCarga && (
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
            {/* MODO CONSULTA: listado de direcciones */}
            {!formularioAbierto ? (
              <>
                {direcciones.length === 0 ? (
                  <p className="perfil-direcciones-descripcion">
                    Todavía no tienes direcciones guardadas.
                  </p>
                ) : (
                  <div className="perfil-direcciones-lista">
                    {direcciones.map((direccion) => (
                      <article
                        key={direccion.id}
                        className="perfil-direcciones-tarjeta"
                      >
                        {/* Cabecera */}
                        <div className="perfil-direcciones-cabecera">
                          <h3>{direccion.alias}</h3>

                          {direccion.predeterminada && (
                            <span className="perfil-direcciones-etiqueta">
                              Predeterminada
                            </span>
                          )}
                        </div>

                        {/* Datos de la dirección */}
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
                            disabled={ocupado}
                          >
                            Modificar
                          </button>

                          <button
                            type="button"
                            className="perfil-direcciones-secundario"
                            onClick={() => marcarPredeterminada(direccion.id)}
                            disabled={direccion.predeterminada || ocupado}
                          >
                            Hacer predeterminada
                          </button>

                          <button
                            type="button"
                            className="perfil-direcciones-eliminar"
                            onClick={() => eliminarDireccion(direccion.id)}
                            disabled={ocupado}
                          >
                            Eliminar
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {/* Añadir una nueva dirección */}
                <button
                  type="button"
                  className="perfil-direcciones-principal"
                  onClick={nuevaDireccion}
                  disabled={ocupado}
                >
                  + Añadir dirección
                </button>
              </>
            ) : (
              /* MODO EDICIÓN: formulario */
              <form
                className="perfil-direcciones-formulario"
                onSubmit={guardarDireccion}
              >
                <h3>
                  {idEditando === null
                    ? "Añadir nueva dirección"
                    : "Modificar dirección"}
                </h3>

                {/* Campos del formulario */}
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
                      maxLength={campo.maximo}
                      required
                      pattern={
                        campo.nombre === "codigoPostal" ? "[0-9]{5}" : undefined
                      }
                      inputMode={
                        campo.nombre === "codigoPostal" ? "numeric" : undefined
                      }
                      disabled={ocupado}
                    />
                  </div>
                ))}

                {/* Guardar o cancelar */}
                <div className="perfil-direcciones-acciones-formulario">
                  <button
                    type="submit"
                    className="perfil-direcciones-principal"
                    disabled={ocupado}
                  >
                    {ocupado ? "Guardando..." : "Guardar dirección"}
                  </button>

                  <button
                    type="button"
                    className="perfil-direcciones-secundario"
                    onClick={cancelarFormulario}
                    disabled={ocupado}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Mensajes de confirmación o error */}
      {mensaje && (
        <p
          className="perfil-direcciones-mensaje"
          role={mensajeError ? "alert" : "status"}
        >
          {mensaje}
        </p>
      )}
    </section>
  );
}

export default ProfileAddresses;
