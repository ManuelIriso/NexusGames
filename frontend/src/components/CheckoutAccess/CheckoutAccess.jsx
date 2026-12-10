/* Permite continuar como invitado o acceder al login con retorno al checkout mediante React Router, sin recargar la aplicación ni alterar el carrito. */

import { useNavigate } from "react-router";
import "./CheckoutAccess.css";

function CheckoutAccess({ invitadoSeleccionado, onContinuarInvitado }) {
  const navigate = useNavigate();

  return (
    <section className="checkout-acceso">
      <h2>¿Ya tienes una cuenta?</h2>

      <p>Puedes iniciar sesión o realizar tu compra sin registrarte.</p>

      <div className="checkout-acceso-opciones">
        <button
          type="button"
          className="checkout-acceso-login"
          onClick={() => navigate("/login", { state: { volverA: "/checkout" } })}
        >
          Iniciar sesión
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
