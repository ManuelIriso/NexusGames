/* Acceso con contraseña y con Google. Ambas opciones utilizan las rutas de authRoutes.js y regresan al checkout si se accedió desde allí; en otro caso, al perfil. */

import { Link, useNavigate, useLocation } from "react-router";
import { UserRound, Eye, EyeOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import "./LoginPage.css";

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // Solo autorizamos el retorno exacto al checkout; cualquier otro valor
  // mantiene el destino habitual y nunca se usa como URL de navegación.
  const destinoTrasLogin =
    location.state?.volverA === "/checkout" ? "/checkout" : "/perfil";

  // Configuración de Google.
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const googleBotonRef = useRef(null);

  // Estados del formulario.
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [errorGoogle, setErrorGoogle] = useState("");

  // Correo recordado.
  const [email, setEmail] = useState(
    () => localStorage.getItem("nexusGamesEmailRecordado") || "",
  );

  const [recordarme, setRecordarme] = useState(
    () => localStorage.getItem("nexusGamesEmailRecordado") !== null,
  );

  function manejarCambioEmail(evento) {
    const nuevoEmail = evento.target.value;

    setEmail(nuevoEmail);
    setMensaje("");

    if (recordarme) {
      localStorage.setItem("nexusGamesEmailRecordado", nuevoEmail);
    }
  }

  function manejarRecordarme(evento) {
    const marcado = evento.target.checked;

    setRecordarme(marcado);

    if (marcado) {
      localStorage.setItem("nexusGamesEmailRecordado", email);
    } else {
      localStorage.removeItem("nexusGamesEmailRecordado");
    }
  }

  // Iniciamos sesión mediante nuestro backend.
  // Envía JSON con POST a /api/auth/login o /api/auth/google y espera un usuario. El navegador gestiona la cookie recibida.
  const iniciarSesion = useCallback(
    async (ruta, datos) => {
      setEnviando(true);
      setMensaje("");

      try {
        const respuesta = await fetch(ruta, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify(datos),
        });

        const resultado = await respuesta.json().catch(() => null);

        if (!respuesta.ok || !resultado?.usuario) {
          throw new Error(
            resultado?.error || "No se ha podido iniciar sesión.",
          );
        }

        // La sesión queda almacenada mediante una cookie protegida.
        navigate(destinoTrasLogin, { replace: true });
      } catch (error) {
        console.error("Error de inicio de sesión:", error);

        setMensaje(
          error.message || "No se ha podido conectar con el servidor.",
        );
      } finally {
        setEnviando(false);
      }
    },
    [navigate, destinoTrasLogin],
  );

  // Inicio de sesión con correo y contraseña.
  async function manejarLogin(evento) {
    evento.preventDefault();

    await iniciarSesion("/api/auth/login", {
      email: email.trim(),
      password,
    });
  }

  // Procesamos la credencial devuelta por Google.
  const manejarRespuestaGoogle = useCallback(
    async (respuestaGoogle) => {
      if (!respuestaGoogle?.credential) {
        setMensaje("Google no ha devuelto una credencial válida.");
        return;
      }

      await iniciarSesion("/api/auth/google", {
        credential: respuestaGoogle.credential,
      });
    },
    [iniciarSesion],
  );

  // Cargamos el botón oficial de Google.
  // Integra el botón oficial de Google en un nodo referenciado por React. La limpieza desactiva la instancia anterior y limpia el contenedor.
  useEffect(() => {
    // Si no tenemos el ID de Google, no cargamos el botón.
    if (!googleClientId) {
      return;
    }

    let activo = true;
    const contenedor = googleBotonRef.current;

    function mostrarBotonGoogle() {
      if (!activo || !contenedor || !window.google?.accounts?.id) {
        return;
      }

      contenedor.innerHTML = "";

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: manejarRespuestaGoogle,
        ux_mode: "popup",
      });

      // Adaptamos la anchura al espacio disponible.
      const anchoBoton = Math.min(
        400,
        Math.floor(contenedor.getBoundingClientRect().width) || 350,
      );

      // NUEVO DISEÑO DEL BOTÓN DE GOOGLE.
      window.google.accounts.id.renderButton(contenedor, {
        type: "standard",
        theme: "outline_dark",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "left",
        width: anchoBoton,
        locale: "es",
      });
    }

    function manejarErrorGoogle() {
      if (activo) {
        setErrorGoogle("No se pudo cargar el acceso con Google.");
      }
    }

    if (window.google?.accounts?.id) {
      mostrarBotonGoogle();

      return () => {
        activo = false;
        if (contenedor) contenedor.innerHTML = "";
      };
    }

    const url = "https://accounts.google.com/gsi/client";

    let script = document.querySelector(`script[src="${url}"]`);

    if (!script) {
      script = document.createElement("script");
      script.src = url;
      script.async = true;
    }

    script.addEventListener("load", mostrarBotonGoogle);
    script.addEventListener("error", manejarErrorGoogle);

    if (!script.parentNode) {
      document.head.appendChild(script);
    }

    return () => {
      activo = false;

      script.removeEventListener("load", mostrarBotonGoogle);
      script.removeEventListener("error", manejarErrorGoogle);

      if (contenedor) contenedor.innerHTML = "";
    };
  }, [googleClientId, manejarRespuestaGoogle]);

  return (
    <section className="login-pagina">
      <div className="login-tarjeta">
        {/* Encabezado */}
        <div className="login-encabezado">
          <UserRound size={42} aria-hidden="true" />

          <h1>Iniciar sesión</h1>

          <p>Accede a tu cuenta de Nexus Games</p>
        </div>

        {/* Formulario de acceso */}
        <form onSubmit={manejarLogin}>
          <div className="login-campo">
            <label htmlFor="login-email">Correo electrónico</label>

            <input
              value={email}
              onChange={manejarCambioEmail}
              type="email"
              id="login-email"
              name="email"
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="login-campo">
            <label htmlFor="login-password">Contraseña</label>

            <div className="login-password-contenedor">
              <input
                type={mostrarContrasena ? "text" : "password"}
                id="login-password"
                name="password"
                placeholder="Introduce tu contraseña"
                autoComplete="current-password"
                value={password}
                onChange={(evento) => {
                  setPassword(evento.target.value);
                  setMensaje("");
                }}
                required
              />

              <button
                type="button"
                className="login-ver-password"
                onClick={() => setMostrarContrasena(!mostrarContrasena)}
                aria-label={
                  mostrarContrasena
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
                aria-pressed={mostrarContrasena}
              >
                {mostrarContrasena ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Recordar correo */}
          <label className="login-recordarme">
            <input
              type="checkbox"
              checked={recordarme}
              onChange={manejarRecordarme}
            />

            <span>Recuérdame</span>
          </label>

          {/* Errores de autenticación */}
          {mensaje && (
            <p className="login-aviso" role="alert">
              {mensaje}
            </p>
          )}

          <a
            href="/recuperar-contrasena"
            style={{
              display: "block",
              marginTop: "8px",
              textAlign: "right",
              color: "#d9b66f",
              textDecoration: "underline",
            }}
          >
            ¿Has olvidado tu contraseña?
          </a>

          <button type="submit" className="login-boton" disabled={enviando}>
            {enviando ? "Iniciando sesión..." : "Iniciar sesión"}
          </button>
        </form>

        {/* Acceso mediante Google */}
        <div
          className="login-google"
          style={{
            marginTop: "24px",
            textAlign: "center",
          }}
        >
          <p style={{ marginBottom: "14px" }}>O continúa con</p>

          <div
            ref={googleBotonRef}
            style={{
              display: "flex",
              justifyContent: "center",
              width: "100%",
              minHeight: "44px",
            }}
          />

          {(!googleClientId || errorGoogle) && (
            <p className="login-aviso" role="alert">
              {!googleClientId
                ? "Falta configurar el acceso con Google."
                : errorGoogle}
            </p>
          )}
        </div>

        {/* Volver a la tienda */}
        <Link to="/" className="login-volver">
          Volver a la tienda
        </Link>

        {/* Registro de usuarios */}
        <p className="login-registro">
          ¿No tienes cuenta? <Link to="/registro">Regístrate</Link>
        </p>
      </div>
    </section>
  );
}

export default LoginPage;
