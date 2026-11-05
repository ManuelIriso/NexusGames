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

  function manejarCambio(evento) {
    const { name, value } = evento.target;

    setDatosCliente((datosAnteriores) => ({
      ...datosAnteriores,
      [name]: value,
    }));

    // Si el cliente modifica un campo, anulamos la
    // confirmación anterior para que vuelva a validar los datos.
    onDatosValidados(null);
  }

  // Esta función se ejecuta al enviar el formulario.
  // El navegador comprueba primero los campos required
  // y los formatos declarados, como type="email".
  function comprobarDatos(evento) {
    // Evitamos que el navegador recargue la página.
    evento.preventDefault();

    // Enviamos una copia de los datos al componente padre.
    // Todavía no se guardan en ninguna base de datos.
    onDatosValidados({ ...datosCliente });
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

      <button type="submit" className="checkout-validar">
        Comprobar datos de compra
      </button>
    </form>
  );
}

export default CheckoutForm;
