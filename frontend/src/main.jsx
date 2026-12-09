/* Entrada de React. Carga los estilos globales, monta App en #root y proporciona el contexto de navegación de BrowserRouter. */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router";

// StrictMode ayuda a detectar durante el desarrollo efectos que requieren una limpieza correcta.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
