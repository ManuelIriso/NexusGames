/* Interfaz de Nexus Assistant. Mantiene el borrador, el historial y los estados de espera y error en React. El catálogo y el modelo se consultan desde chatRoutes.js. */

import { useState, useEffect, useRef } from "react";
import { Bot, MessageCircle, Send, X, Trash2 } from "lucide-react";

import "./ChatAssistant.css";

// Mensaje inicial del asistente.
const MENSAJE_INICIAL = {
  role: "model",
  text: "¡Hola! Soy Nexus Assistant, el asistente virtual de Nexus Games. ¿Te ayudo a encontrar tu próximo juego de mesa?",
};

function ChatAssistant() {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [mensajes, setMensajes] = useState([MENSAJE_INICIAL]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const finalChat = useRef(null);
  // Bloqueo inmediato entre envíos, sin esperar al siguiente renderizado.
  const enviando = useRef(false);

  // La referencia marca el final de la conversación. Si el panel está abierto,
  // los cambios de historial, espera o error desplazan esa zona a la vista.
  useEffect(() => {
    if (abierto) {
      finalChat.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [mensajes, cargando, abierto, error]);

  // Escape cierra el panel abierto. La limpieza retira el manejador global
  // cuando cambia la apertura o se desmonta el componente.
  useEffect(() => {
    if (!abierto) return;

    function cerrarConEscape(evento) {
      if (evento.key === "Escape") {
        setAbierto(false);
      }
    }

    window.addEventListener("keydown", cerrarConEscape);

    return () => {
      window.removeEventListener("keydown", cerrarConEscape);
    };
  }, [abierto]);

  // POST /api/chat envía la pregunta y hasta seis mensajes previos en JSON.
  // La respuesta se añade con rol model y los fallos se muestran en el panel.
  async function enviarMensaje(evento) {
    evento.preventDefault();

    const pregunta = mensaje.trim();

    if (!pregunta || pregunta.length > 500 || enviando.current) {
      return;
    }

    enviando.current = true;

    const historial = mensajes.slice(-6);

    const mensajeUsuario = {
      role: "user",
      text: pregunta,
    };

    setMensajes((anteriores) => [...anteriores, mensajeUsuario]);

    setMensaje("");
    setCargando(true);
    setError("");

    try {
      const respuesta = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mensaje: pregunta,
          historial,
        }),
        // Limita la espera del navegador; no cancela por sí sola el trabajo de Gemini.
        signal: AbortSignal.timeout(45000),
      });

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok || !datos?.respuesta) {
        throw new Error(
          datos?.error || "No se pudo contactar con el asistente.",
        );
      }

      setMensajes((anteriores) => [
        ...anteriores,
        {
          role: "model",
          text: datos.respuesta,
        },
      ]);
    } catch (error) {
      setError(
        error.name === "TimeoutError"
          ? "El asistente está tardando demasiado. Inténtalo nuevamente."
          : error.message,
      );
    } finally {
      enviando.current = false;
      setCargando(false);
    }
  }

  // Reiniciamos la conversación.
  // Reinicia el historial local y el borrador cuando no hay un envío en curso.
  function limpiarChat() {
    if (enviando.current) return;

    setMensajes([MENSAJE_INICIAL]);
    setMensaje("");
    setError("");
  }

  return (
    <div className="nexus-chat">
      {/* Ventana del asistente */}
      {abierto && (
        <section
          className="nexus-chat-ventana"
          aria-label="Asistente virtual de Nexus Games"
        >
          {/* Cabecera */}
          <header className="nexus-chat-cabecera">
            <div className="nexus-chat-identidad">
              <Bot size={30} />

              <div>
                <h3>Nexus Assistant</h3>
                <span>Asistente virtual con IA</span>
              </div>
            </div>

            <div className="nexus-chat-acciones">
              <button
                type="button"
                onClick={limpiarChat}
                title="Limpiar conversación"
                aria-label="Limpiar conversación"
                disabled={cargando}
              >
                <Trash2 size={18} />
              </button>

              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar asistente"
                title="Cerrar asistente"
              >
                <X size={23} />
              </button>
            </div>
          </header>

          {/* Conversación */}
          <div className="nexus-chat-mensajes" role="log" aria-live="polite">
            {mensajes.map((item, indice) => (
              <div
                key={indice}
                className={`nexus-chat-mensaje ${
                  item.role === "user"
                    ? "nexus-chat-usuario"
                    : "nexus-chat-asistente"
                }`}
              >
                {item.text}
              </div>
            ))}

            {cargando && (
              <div className="nexus-chat-mensaje nexus-chat-asistente">
                <div
                  className="nexus-chat-escribiendo"
                  aria-label="Generando respuesta"
                >
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            )}

            {error && (
              <p className="nexus-chat-error" role="alert">
                {error}
              </p>
            )}

            <div ref={finalChat}></div>
          </div>

          {/* Formulario */}
          <form className="nexus-chat-formulario" onSubmit={enviarMensaje}>
            <input
              type="text"
              value={mensaje}
              onChange={(evento) => setMensaje(evento.target.value)}
              placeholder="Escribe tu mensaje..."
              aria-label="Pregunta al asistente"
              maxLength={500}
              autoComplete="off"
            />

            <button
              type="submit"
              disabled={cargando || !mensaje.trim()}
              aria-label="Enviar mensaje"
              title="Enviar mensaje"
            >
              <Send size={20} />
            </button>
          </form>

          <footer className="nexus-chat-pie">
            <span>Impulsado por Google Gemini</span>
            <small>
              La IA puede cometer errores. No compartas datos personales.
            </small>
          </footer>
        </section>
      )}

      {/* Botón flotante */}
      <button
        type="button"
        className="nexus-chat-flotante"
        onClick={() => setAbierto((anterior) => !anterior)}
        aria-label={abierto ? "Cerrar asistente" : "Abrir asistente"}
        aria-expanded={abierto}
        title="Nexus Assistant"
      >
        {abierto ? <X size={28} /> : <MessageCircle size={28} />}
      </button>
    </div>
  );
}

export default ChatAssistant;
