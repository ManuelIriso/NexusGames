/* Formulario de contacto y entrega. Conserva un borrador local, muestra errores por campo y entrega los datos aceptados a CheckoutPage. */

import { useState } from "react";
import "./CheckoutForm.css";

// Recibimos una función del componente padre.
// La utilizaremos para comunicarle los datos del cliente.

function CheckoutForm({ onDatosValidados }) {
  const [datosCliente, setDatosCliente] = useState({
    nombre: "",
    email: "",
    telefono: "",
    apellidos: "",
    pais: "España",
    direccion: "",
    direccionAdicional: "",
    localidad: "",
    provincia: "",
    codigoPostal: "",
    notas: "",
  });

  // Guardamos el mensaje de error que queremos mostrar.
  const [errorValidacion, setErrorValidacion] = useState("");

  function manejarCambio(evento) {
    const { name, value } = evento.target;

    setDatosCliente((datosAnteriores) => ({
      ...datosAnteriores,
      [name]: value,
    }));

    // Si el cliente modifica un campo, anulamos la
    // confirmación anterior para que vuelva a validar los datos.
    onDatosValidados(null);

    // Eliminamos el error anterior cuando se modifica un campo.
    setErrorValidacion("");
  }

  // Ejecuta la validación del formulario antes de pasar los datos al componente que prepara el pedido.
  function comprobarDatos(evento) {
    // Evitamos que el navegador recargue la página.
    evento.preventDefault();

    // Eliminamos los espacios al principio y al final
    // de todos los campos del formulario.
    const datosLimpios = Object.fromEntries(
      Object.entries(datosCliente).map(([campo, valor]) => [
        campo,
        valor.trim(),
      ]),
    );

    // Identificamos los campos que son obligatorios.
    const camposObligatorios = [
      "nombre",
      "apellidos",
      "email",
      "pais",
      "direccion",
      "localidad",
      "provincia",
      "codigoPostal",
    ];

    // Comprobamos que los campos obligatorios no estén
    // vacíos ni contengan únicamente espacios.
    const camposIncompletos = camposObligatorios.some(
      (campo) => datosLimpios[campo] === "",
    );

    if (camposIncompletos) {
      setErrorValidacion(
        "Debes completar correctamente todos los campos obligatorios.",
      );

      // Anulamos cualquier validación anterior.
      onDatosValidados(null);
      return;
    }

    // Si la dirección es española, comprobamos que
    // el código postal tenga exactamente cinco dígitos.
    if (
      datosLimpios.pais.toLowerCase() === "españa" &&
      !/^\d{5}$/.test(datosLimpios.codigoPostal)
    ) {
      setErrorValidacion(
        "El código postal español debe contener cinco dígitos.",
      );

      onDatosValidados(null);
      return;
    }

    // Si todas las comprobaciones son correctas,
    // eliminamos cualquier error anterior.
    setErrorValidacion("");

    // Enviamos los datos comprobados al componente padre.
    // Todavía no guardamos nada en la base de datos.
    onDatosValidados(datosLimpios);
  }

  return (
    <form className="checkout-formulario" onSubmit={comprobarDatos}>
      <h2>Datos de contacto</h2>

      <div className="checkout-campo">
        <label htmlFor="cliente-nombre">Nombre</label>
        <input
          type="text"
          id="cliente-nombre"
          name="nombre"
          value={datosCliente.nombre}
          onChange={manejarCambio}
          autoComplete="name"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-apellidos">Apellidos</label>
        <input
          type="text"
          id="cliente-apellidos"
          name="apellidos"
          value={datosCliente.apellidos}
          onChange={manejarCambio}
          autoComplete="family-name"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-email">Correo electrónico</label>
        <input
          type="email"
          id="cliente-email"
          name="email"
          value={datosCliente.email}
          onChange={manejarCambio}
          autoComplete="email"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-telefono">Teléfono (opcional)</label>
        <input
          type="tel"
          id="cliente-telefono"
          name="telefono"
          value={datosCliente.telefono}
          onChange={manejarCambio}
          autoComplete="tel"
        />
      </div>

      <h2>Dirección de envío</h2>

      <div className="checkout-campo">
        <label htmlFor="cliente-pais">País o región</label>
        <input
          type="text"
          id="cliente-pais"
          name="pais"
          value={datosCliente.pais}
          onChange={manejarCambio}
          autoComplete="country-name"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-direccion">Dirección</label>
        <input
          type="text"
          id="cliente-direccion"
          name="direccion"
          value={datosCliente.direccion}
          onChange={manejarCambio}
          autoComplete="address-line1"
          placeholder="Calle y número"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-direccion-adicional">
          Piso, puerta o información adicional (opcional)
        </label>
        <input
          type="text"
          id="cliente-direccion-adicional"
          name="direccionAdicional"
          value={datosCliente.direccionAdicional}
          onChange={manejarCambio}
          autoComplete="address-line2"
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-localidad">Localidad</label>
        <input
          type="text"
          id="cliente-localidad"
          name="localidad"
          value={datosCliente.localidad}
          onChange={manejarCambio}
          autoComplete="address-level2"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-provincia">Provincia</label>
        <input
          type="text"
          id="cliente-provincia"
          name="provincia"
          value={datosCliente.provincia}
          onChange={manejarCambio}
          autoComplete="address-level1"
          required
        />
      </div>

      <div className="checkout-campo">
        <label htmlFor="cliente-codigo-postal">Código postal</label>
        <input
          type="text"
          id="cliente-codigo-postal"
          name="codigoPostal"
          value={datosCliente.codigoPostal}
          onChange={manejarCambio}
          autoComplete="postal-code"
          required
        />
      </div>

      <h2>Información adicional</h2>

      <div className="checkout-campo">
        <label htmlFor="cliente-notas">Notas del pedido (opcional)</label>
        <textarea
          id="cliente-notas"
          name="notas"
          value={datosCliente.notas}
          onChange={manejarCambio}
          placeholder="Indicaciones para la entrega..."
          rows="4"
        />
      </div>

      {/* Mostramos el mensaje cuando existe un error de validación */}
      {errorValidacion && (
        <p className="checkout-error-validacion" role="alert">
          {errorValidacion}
        </p>
      )}

      <button type="submit" className="checkout-validar">
        Comprobar datos de compra
      </button>
    </form>
  );
}

export default CheckoutForm;
