/* Muestra los datos de transferencia de demostración y la referencia del pedido pendiente de pago. */

import { Landmark } from "lucide-react";
import "./TransferInstructions.css";

function TransferInstructions({ pedido }) {
  const referencia = `NG-${String(pedido.id).padStart(5, "0")}`;

  const importe = Number(pedido.total).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });

  return (
    <section className="transferencia-instrucciones">
      <h2>
        <Landmark size={26} />
        Instrucciones de transferencia bancaria
      </h2>

      <span className="transferencia-pendiente">
        Pendiente de pago
      </span>

      <p>
        Tu pedido se ha registrado correctamente.
        Queda pendiente de la confirmación de la transferencia.
      </p>

      <div className="transferencia-datos">
        <div>
          <span>Beneficiario</span>
          <strong>Nexus Games</strong>
        </div>

        <div>
          <span>IBAN</span>
          <strong>ESXX XXXX XXXX XXXX XXXX XXXX</strong>
        </div>

        <div>
          <span>Concepto</span>
          <strong>{referencia}</strong>
        </div>

        <div className="transferencia-total">
          <span>Importe total</span>
          <strong>{importe}</strong>
        </div>
      </div>

      <p className="transferencia-aviso">
        Operación simulada con fines académicos.
        Los datos bancarios son ficticios.
        No debes realizar ninguna transferencia real.
      </p>
    </section>
  );
}

export default TransferInstructions;