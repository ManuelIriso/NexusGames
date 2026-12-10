/* Pantallas de solicitud de correo y cambio de contraseña. El enlace de recuperación conecta ambas pantallas mediante un token en la URL. App aporta el único main; cada pantalla conserva su contenedor visual y su sección con título. */

import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Mail, LockKeyhole } from "lucide-react";

import "./PasswordRecoveryPages.css";

// ================================================
// PÁGINA 1: SOLICITAR CORREO DE RECUPERACIÓN
// ================================================

export function RecuperarContrasenaPage() {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // POST /api/auth/solicitar-recuperacion envía el correo. El resultado actualiza el mensaje del formulario.
  async function solicitarRecuperacion(evento) {
    evento.preventDefault();

    if (enviando) return;

    setEnviando(true);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/auth/solicitar-recuperacion", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({ email: email.trim() }),
      });

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(datos?.error || "No se pudo enviar la solicitud.");
      }

      setMensaje(datos.mensaje);
    } catch (errorSolicitud) {
      setError(errorSolicitud.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="recuperacion-pagina">
      <section className="recuperacion-tarjeta">
        <Mail size={35} aria-hidden="true" />

        <h1>Recuperar contraseña</h1>

        <p>
          Introduce el correo electrónico de tu cuenta de Nexus Games. Si existe
          una cuenta compatible, recibirás un enlace para crear una nueva
          contraseña.
        </p>

        {!mensaje ? (
          <form onSubmit={solicitarRecuperacion}>
            <label htmlFor="recuperacion-email">Correo electrónico</label>

            <input
              id="recuperacion-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              placeholder="correo@ejemplo.com"
              maxLength={254}
              required
              disabled={enviando}
            />

            {error && (
              <p className="recuperacion-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar enlace de recuperación"}
            </button>
          </form>
        ) : (
          <p className="recuperacion-exito" role="status">
            {mensaje}
          </p>
        )}

        <Link to="/login" className="recuperacion-enlace">
          Volver a iniciar sesión
        </Link>
      </section>
    </div>
  );
}

// ================================================
// PÁGINA 2: RESTABLECER CONTRASEÑA
// ================================================

export function RestablecerContrasenaPage() {
  // Leemos el token una única vez al entrar.
  const [token] = useState(
    () => new URLSearchParams(window.location.search).get("token") || "",
  );

  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    // Evitamos divulgar el token mediante Referer.
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";

    document.head.appendChild(meta);

    // Lo retiramos también de la barra de direcciones.
    if (token) {
      const url = new URL(window.location.href);
      url.searchParams.delete("token");

      window.history.replaceState(
        window.history.state,
        "",
        url.pathname + url.search + url.hash,
      );
    }

    return () => {
      meta.remove();
    };
  }, [token]);

  // POST /api/auth/restablecer-contrasena envía el token del enlace y la nueva contraseña al router de recuperación.
  async function restablecerContrasena(evento) {
    evento.preventDefault();

    if (enviando) return;

    setError("");
    setMensaje("");

    if (contrasena.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    if (new TextEncoder().encode(contrasena).length > 72) {
      setError("La contraseña es demasiado larga.");
      return;
    }

    if (contrasena !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setEnviando(true);

    try {
      const respuesta = await fetch("/api/auth/restablecer-contrasena", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          token,
          nuevaContrasena: contrasena,
        }),
      });

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(
          datos?.error || "No se pudo restablecer la contraseña.",
        );
      }

      setContrasena("");
      setConfirmacion("");
      setMensaje(datos.mensaje);
    } catch (errorSolicitud) {
      setError(errorSolicitud.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="recuperacion-pagina">
      <section className="recuperacion-tarjeta">
        <LockKeyhole size={35} aria-hidden="true" />

        <h1>Nueva contraseña</h1>

        {!token ? (
          <>
            <p className="recuperacion-error" role="alert">
              No hay un enlace de recuperación válido.
            </p>

            <Link to="/recuperar-contrasena" className="recuperacion-enlace">
              Solicitar otro enlace
            </Link>
          </>
        ) : mensaje ? (
          <>
            <p className="recuperacion-exito" role="status">
              {mensaje}
            </p>

            <Link to="/login" className="recuperacion-enlace">
              Ir a iniciar sesión
            </Link>
          </>
        ) : (
          <>
            <p>
              Introduce y confirma tu nueva contraseña. El enlace solo puede
              utilizarse una vez.
            </p>

            <form onSubmit={restablecerContrasena}>
              <label htmlFor="nueva-contrasena">Nueva contraseña</label>

              <input
                id="nueva-contrasena"
                type="password"
                autoComplete="new-password"
                value={contrasena}
                onChange={(evento) => {
                  setContrasena(evento.target.value);
                  setError("");
                }}
                minLength={8}
                required
                disabled={enviando}
              />

              <label htmlFor="confirmar-contrasena">Confirmar contraseña</label>

              <input
                id="confirmar-contrasena"
                type="password"
                autoComplete="new-password"
                value={confirmacion}
                onChange={(evento) => {
                  setConfirmacion(evento.target.value);
                  setError("");
                }}
                minLength={8}
                required
                disabled={enviando}
              />

              {error && (
                <p className="recuperacion-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" disabled={enviando}>
                {enviando ? "Actualizando..." : "Guardar nueva contraseña"}
              </button>
            </form>

            <Link to="/recuperar-contrasena" className="recuperacion-enlace">
              Solicitar otro enlace
            </Link>
          </>
        )}
      </section>
    </div>
  );
}
