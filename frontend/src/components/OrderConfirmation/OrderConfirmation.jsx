/* Presenta los datos del pedido confirmado que recibe del checkout, usando los importes de la respuesta del servidor. */

import { Link } from "react-router";
import { CheckCircle2 } from "lucide-react";

import "./OrderConfirmation.css";

function OrderConfirmation({ pedido }) {
  // Convertimos los importes a formato de moneda española.
  function formatearPrecio(precio) {
    return Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });
  }

  const cliente = pedido.cliente;

  const esTransferencia =
    pedido.metodoPago === "transferencia";

  const pagoConfirmado =
    pedido.estadoPago === "pagado";

  const referencia = `NG-${String(pedido.id).padStart(5, "0")}`;

  return (
    <section className="confirmacion-pedido">
      {/* Cabecera de la confirmación */}
      <div className="confirmacion-encabezado">
        <CheckCircle2 size={42} aria-hidden="true" />

        <div>
          <h2>
            {pagoConfirmado
              ? "¡Pago confirmado correctamente!"
              : "¡Pedido registrado correctamente!"}
          </h2>

          <p>Referencia del pedido: {referencia}</p>

          <p>
            {pagoConfirmado
              ? "Has completado correctamente la simulación de compra."
              : esTransferencia
                ? "Tu pedido está pendiente de confirmar la transferencia."
                : "El pago todavía no ha sido verificado."}
          </p>
        </div>
      </div>

      {/* Aclaramos que no se trata de un pedido real */}
      <p className="confirmacion-aviso" role="status">
        {pagoConfirmado && !esTransferencia
          ? "El pago ha sido verificado por Stripe en su entorno de pruebas. No se ha realizado ningún cobro real."
          : esTransferencia
            ? "La transferencia bancaria es una simulación académica. No debes realizar ningún ingreso real."
            : "Este pedido es una demostración. No se ha realizado ningún cobro real."}
      </p>

      {/* Información del cliente, envío y pago */}
      <div className="confirmacion-informacion">
        {/* Datos del comprador */}
        <article className="confirmacion-tarjeta">
          <h3>Datos del comprador</h3>

          <p>
            {cliente.nombre} {cliente.apellidos}
          </p>

          <p>{cliente.email}</p>

          {cliente.telefono && (
            <p>Teléfono: {cliente.telefono}</p>
          )}

          <h4>Dirección de envío</h4>

          <p>{cliente.direccion ?? cliente.calle}</p>

          {cliente.direccionAdicional && (
            <p>{cliente.direccionAdicional}</p>
          )}

          <p>
            {cliente.codigoPostal}{" "}
            {cliente.localidad || cliente.ciudad}
          </p>

          <p>
            {cliente.provincia}
            {cliente.pais ? `, ${cliente.pais}` : ""}
          </p>
        </article>

        {/* Opciones elegidas durante el checkout */}
        <article className="confirmacion-tarjeta">
          <h3>Envío y pago</h3>

          <h4>Método de envío</h4>

          <p>
            {pedido.tipoEnvio === "estandar"
              ? "Envío estándar"
              : "Envío exprés"}
          </p>

          <h4>Método de pago</h4>

          <p>
            {esTransferencia
              ? "Transferencia bancaria (simulación)"
              : "Tarjeta bancaria mediante Stripe (prueba)"}
          </p>

          <h4>Estado del pago</h4>

          <p
            style={{
              color: pagoConfirmado
                ? "#4ade80"
                : "#d9b66f",
              fontWeight: "bold",
            }}
          >
            {pagoConfirmado
              ? "Pagado"
              : pedido.estadoPago === "pendiente"
                ? "Pendiente de pago"
                : "No verificado"}
          </p>

          {/* Mostramos las notas solamente si existen */}
          {cliente.notas && (
            <>
              <h4>Notas del pedido</h4>
              <p>{cliente.notas}</p>
            </>
          )}
        </article>
      </div>

      {/* Resumen de los productos incluidos en el pedido */}
      <article className="confirmacion-tarjeta">
        <h3>Productos del pedido</h3>

        <ul className="confirmacion-productos">
          {pedido.productos.map((producto) => (
            <li
              key={producto.id}
              className="confirmacion-producto"
            >
              <img src={producto.imagen} alt="" />

              <div className="confirmacion-producto-info">
                <h4>{producto.nombre}</h4>

                <p>
                  {formatearPrecio(producto.precio)}
                  {" × "}
                  {producto.cantidad}
                </p>
              </div>

              <strong>
                {formatearPrecio(
                  producto.precio * producto.cantidad,
                )}
              </strong>
            </li>
          ))}
        </ul>

        {/* Desglose económico de la compra simulada */}
        <div className="confirmacion-totales">
          <div>
            <span>Subtotal</span>

            <strong>
              {formatearPrecio(pedido.subtotal)}
            </strong>
          </div>

          <div>
            <span>Gastos de envío</span>

            <strong>
              {formatearPrecio(pedido.costeEnvio)}
            </strong>
          </div>

          <div className="confirmacion-total-final">
            <span>Total del pedido</span>

            <strong>
              {formatearPrecio(pedido.total)}
            </strong>
          </div>
        </div>
      </article>

      {/* Permitimos regresar al catálogo */}
      <Link to="/" className="confirmacion-volver">
        Volver a la tienda
      </Link>
    </section>
  );
}

export default OrderConfirmation;