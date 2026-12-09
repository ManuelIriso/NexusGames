/* Selector controlado por CheckoutPage. La elección entre tarjeta y transferencia determina qué endpoint se utiliza para registrar la compra. */

// Importamos los estilos exclusivos del componente.
import "./PaymentOptions.css";
// Importamos los iconos de tarjeta bancaria y entidad bancaria.
import { CreditCard, Landmark } from "lucide-react";

// Este componente muestra los métodos de pago disponibles.
//
// Recibe dos props desde CheckoutPage:
// metodoPago: método seleccionado actualmente.
// onCambiarPago: función que actualiza el método elegido.
function PaymentOptions({ metodoPago, onCambiarPago }) {
  return (
    <section className="checkout-pago">
      <h2>Método de pago</h2>

      {/* Primera opción: tarjeta bancaria */}
      <label className="checkout-pago-opcion">
        <input
          type="radio"
          name="metodoPago"
          value="tarjeta"
          checked={metodoPago === "tarjeta"}
          onChange={() => onCambiarPago("tarjeta")}
        />
        {/* Icono que representa el pago con tarjeta */}
        <CreditCard size={20} aria-hidden="true" />

        <span>Tarjeta</span>
      </label>

      {/* Segunda opción: transferencia bancaria */}
      <label className="checkout-pago-opcion">
        <input
          type="radio"
          name="metodoPago"
          value="transferencia"
          checked={metodoPago === "transferencia"}
          onChange={() => onCambiarPago("transferencia")}
        />
        <Landmark size={20} aria-hidden="true" />

        <span>Transferencia bancaria</span>
      </label>

      {/* Información sobre el estado actual de los pagos */}
      <p className="checkout-pago-aviso">
        Los métodos de pago son demostrativos. Todavía no se procesan pagos
        reales.
      </p>
    </section>
  );
}

// Permitimos utilizar PaymentOptions en otros componentes.
export default PaymentOptions;
