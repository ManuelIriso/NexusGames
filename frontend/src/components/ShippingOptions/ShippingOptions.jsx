/* Presenta las modalidades de envío y comunica la selección al checkout. El precio definitivo se calcula en el backend. */

// Importamos los estilos CSS exclusivos de este componente.
import "./ShippingOptions.css";

// Componente encargado de mostrar las opciones de envío.
//
// Recibe dos props desde CheckoutPage:
// tipoEnvio: almacena el método seleccionado actualmente.
// onCambiarEnvio: función que permite cambiar el método seleccionado.
function ShippingOptions({ tipoEnvio, onCambiarEnvio }) {
  return (
    <section className="checkout-envio">
      <h2>Método de envío</h2>

      {/* Primera opción: envío estándar */}
      <label className="checkout-envio-opcion">
        <input
          type="radio"
          name="tipoEnvio"
          value="estandar"
          // Comprobamos si este método está seleccionado.
          checked={tipoEnvio === "estandar"}
          // Cuando el usuario lo selecciona, actualizamos el estado.
          onChange={() => onCambiarEnvio("estandar")}
        />

        <span>Envío estándar</span>
        <strong>4,95 €</strong>
      </label>

      {/* Segunda opción: envío exprés */}
      <label className="checkout-envio-opcion">
        <input
          type="radio"
          name="tipoEnvio"
          value="express"
          // Marcamos esta opción cuando tipoEnvio es "express".
          checked={tipoEnvio === "express"}
          // Comunicamos al componente padre el método seleccionado.
          onChange={() => onCambiarEnvio("express")}
        />

        <span>Envío exprés</span>
        <strong>8,95 €</strong>
      </label>
    </section>
  );
}

// Permitimos importar este componente desde otros archivos.
export default ShippingOptions;
