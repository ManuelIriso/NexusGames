# Frontend de Nexus Games

Interfaz en español de la tienda: catálogo de juegos de mesa y merchandising, carrito, checkout como invitado o con cuenta, perfil, recuperación de contraseña, administración y asistente de catálogo.

Utiliza React, React Router, Vite, CSS, Motion y Lucide. ESLint comprueba el código. Las peticiones `/api` se reenvían al backend local del puerto 3000 durante el desarrollo.

Desde esta carpeta, en PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev -- --host localhost --port 5173 --strictPort
```

Abrir `http://localhost:5173`. También deben instalarse las dependencias de la raíz y del backend y prepararse MySQL siguiendo la [guía principal](../GUIA_INSTALACION.md).

La plantilla `.env.example` se copia a `.env.local` solo si ese archivo aún no existe. Su única variable, `VITE_GOOGLE_CLIENT_ID`, es opcional y pública; nunca incluir secretos en variables `VITE_`. Reiniciar Vite tras cambiarla.

Otros comandos disponibles:

```powershell
npm.cmd run build
npm.cmd run lint
```

`build` genera `dist/`; `lint` ejecuta ESLint. La entrega de código fuente no necesita incluir `dist/` ni `node_modules/`. La configuración de MySQL, las integraciones y las pruebas se documentan en la guía principal; este README no sustituye ese procedimiento.
