/* Presenta la elección de continuar como invitado y comunica la selección a CheckoutPage mediante una prop. El control de inicio de sesión está deshabilitado. */

import "./CheckoutAccess.css";

function CheckoutAccess({ invitadoSeleccionado, onContinuarInvitado }) {
  return (
    <section className="checkout-acceso">
      <h2>¿Ya tienes una cuenta?</h2>

      <p>Puedes iniciar sesión o realizar tu compra sin registrarte.</p>

      <div className="checkout-acceso-opciones">
        <button type="button" className="checkout-acceso-login" disabled>
          Iniciar sesión (próximamente)
        </button>

        <button
          type="button"
          className="checkout-acceso-invitado"
          onClick={onContinuarInvitado}
          aria-pressed={invitadoSeleccionado}
        >
          Continuar como invitado
        </button>
      </div>

      {invitadoSeleccionado && (
        <p className="checkout-acceso-confirmacion" role="status">
          Estás comprando como invitado. No necesitas crear una cuenta.
        </p>
      )}
    </section>
  );
}

export default CheckoutAccess;
