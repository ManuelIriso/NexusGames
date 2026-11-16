import { Link } from "react-router";
import { CheckCircle2 } from "lucide-react";

import "./OrderConfirmation.css";

// Este componente recibe el pedido que hemos construido
// y confirmado desde CheckoutPage.
function OrderConfirmation({ pedido }) {
  // Convertimos los importes a formato de moneda española.
  function formatearPrecio(precio) {
    return Number(precio).toLocaleString("es-ES", {
      style: "currency",
      currency: "EUR",
    });
  }

  // Obtenemos los datos de contacto y envío del pedido.
  const cliente = pedido.cliente;

  return (
    <section className="confirmacion-pedido">
      {/* Cabecera de la confirmación */}
      <div className="confirmacion-encabezado">
        <CheckCircle2 size={42} aria-hidden="true" />

        <div>
          <h2>Pedido de demostración confirmado</h2>
          <p>Has completado correctamente la simulación de compra.</p>
        </div>
      </div>

      {/* Aclaramos que no se trata de un pedido real */}
      <p className="confirmacion-aviso" role="status">
        Este pedido es una demostración. No se ha realizado ningún cobro ni se
        ha registrado una compra real.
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

          {cliente.telefono && <p>Teléfono: {cliente.telefono}</p>}

          <h4>Dirección de envío</h4>

          <p>{cliente.direccion}</p>

          {cliente.direccionAdicional && <p>{cliente.direccionAdicional}</p>}

          <p>
            {cliente.codigoPostal} {cliente.localidad}
          </p>

          <p>
            {cliente.provincia}, {cliente.pais}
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
            {pedido.metodoPago === "tarjeta"
              ? "Tarjeta bancaria (simulación)"
              : "Transferencia bancaria (simulación)"}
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
            <li key={producto.id} className="confirmacion-producto">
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
                {formatearPrecio(producto.precio * producto.cantidad)}
              </strong>
            </li>
          ))}
        </ul>

        {/* Desglose económico de la compra simulada */}
        <div className="confirmacion-totales">
          <div>
            <span>Subtotal</span>
            <strong>{formatearPrecio(pedido.subtotal)}</strong>
          </div>

          <div>
            <span>Gastos de envío</span>
            <strong>{formatearPrecio(pedido.costeEnvio)}</strong>
          </div>

          <div className="confirmacion-total-final">
            <span>Total del pedido</span>
            <strong>{formatearPrecio(pedido.total)}</strong>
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
