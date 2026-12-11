# Nexus Games

![Logotipo de Nexus Games](frontend/public/nexus-games-logo.png)

**Tienda online de juegos de mesa y merchandising desarrollada como proyecto académico.**

Nexus Games reúne un catálogo de productos, un proceso de compra para invitados y usuarios registrados y un panel de administración. La interfaz está disponible en español e incorpora pagos de demostración y un asistente de catálogo basado en Google Gemini.

[Guía de instalación](GUIA_INSTALACION.md) · [Documentación de la base de datos](backend/database/README.md) · [Documentación del frontend](frontend/README.md)

## Contexto académico

| Dato | Información |
| --- | --- |
| Autor | Manuel de Iriso Barcia |
| Formación | Ciclo Formativo de Grado Superior en Desarrollo de Aplicaciones Multiplataforma |
| Centro | IES Punta del Verde |
| Curso académico | 2026/2027 |

## Funcionalidades del cliente

- **Catálogo:** navegación por categorías, búsqueda por nombre, ordenación por precio y detalle de productos.
- **Carrito y compra:** gestión del carrito y compra como invitado o usuario registrado.
- **Autenticación:** registro e inicio de sesión con contraseña y acceso mediante Google.
- **Recuperación de contraseña:** envío de enlaces temporales por correo, tokens de un solo uso y revocación de sesiones al restablecer la contraseña.
- **Área personal:** gestión del perfil, direcciones e historial de pedidos.
- **Pagos de demostración:** transferencia bancaria de demostración y pago mediante Stripe en modo de pruebas.
- **Nexus Assistant:** asistente de consultas sobre el catálogo mediante Google Gemini.

## Funcionalidades del administrador

- Gestión de productos y categorías.
- Gestión de imágenes del catálogo.
- Gestión del inventario y las existencias de productos.
- Gestión de usuarios y roles.
- Gestión de pedidos, estados y confirmación de pagos por transferencia.

## Tecnologías utilizadas

| Área | Tecnologías |
| --- | --- |
| Frontend | React, React Router, Vite, JavaScript, HTML, CSS, Motion y Lucide |
| Backend | Node.js, Express, mysql2, bcryptjs, cookie-parser, express-rate-limit, Multer y dotenv |
| Base de datos | MySQL 8.4 y scripts SQL de esquema y datos de demostración |
| Integraciones | Stripe, Google Identity Services y Google Auth Library, Google Gemini mediante `@google/genai`, correo SMTP mediante Nodemailer |
| Herramientas de desarrollo | Git, GitHub, npm, ESLint, Docker Compose, Docker Desktop y Adminer |

El frontend consume la API de Express. Durante el desarrollo, Vite reenvía las peticiones `/api` al backend local. Docker Compose prepara MySQL y Adminer; los procesos del frontend y backend se ejecutan por separado siguiendo la guía de instalación.

## Estructura del repositorio

```text
NexusGames/
├── README.md
├── GUIA_INSTALACION.md
├── package.json
├── package-lock.json
├── backend/
│   ├── .env.example
│   ├── compose.yaml
│   ├── package.json
│   ├── package-lock.json
│   ├── database/
│   │   ├── README.md
│   │   ├── 01_esquema_definitivo.sql
│   │   ├── 02_datos_demo.sql
│   │   ├── 04_migracion_recuperacion.sql
│   │   └── historicos/
│   └── src/
│       ├── server.js
│       ├── config/
│       └── routes/
└── frontend/
    ├── README.md
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── index.html
    ├── vite.config.js
    ├── public/
    │   ├── nexus-games-logo.png
    │   └── productos/
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── components/
        ├── pages/
        ├── assets/
        ├── data/
        └── utils/
```

Las dependencias se instalan en la raíz, el backend y el frontend. Para una base nueva se utilizan únicamente `01_esquema_definitivo.sql` y `02_datos_demo.sql`, en ese orden. Los scripts de migración e históricos tienen otros propósitos y no deben ejecutarse indiscriminadamente.

## Instalación

### Requisitos básicos

- Node.js 24 y npm. La referencia documentada es Node.js 24.22.0 con npm 11.19.1.
- Docker Desktop con el motor de contenedores Linux y Docker Compose; en Windows, WSL 2 habilitado.
- Git para clonar el repositorio, o una copia descargada de sus fuentes.
- Puertos locales disponibles según el procedimiento elegido y conexión para descargar dependencias e imágenes cuando no estén en caché.
- Credenciales propias de pruebas para las integraciones externas que se quieran utilizar.

La **[guía principal de instalación](GUIA_INSTALACION.md)** contiene los comandos, la preparación de variables de entorno, las alternativas de MySQL, el arranque de la aplicación y las comprobaciones. Sus ejemplos utilizan PowerShell en Windows.

Las plantillas `.env.example` permiten preparar la configuración local sin incluir secretos en el repositorio. No se deben sobrescribir archivos privados existentes ni publicar credenciales en variables del frontend.

## Validaciones técnicas

### Instalación aislada con Docker Compose

El **11/12/2026 se superaron 16 comprobaciones** de instalación limpia con un proyecto Compose independiente, puertos alternativos y un volumen nuevo. Se utilizó **MySQL 8.4.13 y Docker Compose 5.7.1**.

| Comprobación | Resultado |
| --- | --- |
| Configuración y plantillas | Verificadas |
| Inicialización automática | Esquema y datos de demostración ejecutados en orden |
| Estructura de la base | 9 tablas, 70 campos, 9 claves primarias y 7 claves foráneas |
| Catálogo inicial | 2 categorías y 6 productos |
| Servicios | MySQL `healthy` y Adminer disponible |
| Persistencia | Datos conservados sin duplicaciones después del reinicio |
| Aislamiento | Entorno habitual y repositorio preservados durante la prueba |

El detalle de las 16 comprobaciones figura en la sección 10 de la guía. Esta validación de MySQL y Adminer es independiente de las pruebas funcionales de la tienda.

### Revisión final del backend

Tras la limpieza del backend del **11/12/2026**, se compararon **ocho casos HTTP antes y después**, con resultados idénticos en pruebas aisladas. Se verificaron el procesamiento JSON y de cookies, respuestas a entradas inválidas de recuperación y la conservación del cuerpo original del webhook de Stripe. Se utilizaron dobles de prueba para las integraciones; este ensayo no valida por sí solo sus servicios externos.

El desarrollador confirmó además **ocho pruebas funcionales manuales superadas**:

1. Arranque del backend.
2. Consulta del catálogo.
3. Inicio de sesión.
4. Recepción del correo de recuperación.
5. Restablecimiento de contraseña.
6. Rechazo de un enlace de recuperación reutilizado.
7. Autenticación con la nueva contraseña.
8. Pago de prueba mediante Stripe con recepción del webhook.

Los escenarios específicos de fallo SMTP y concurrencia no se han validado expresamente. El alcance y las limitaciones de las pruebas se documentan en la sección 9 de la guía.

## Alcance académico e integraciones

Nexus Games es un proyecto académico. La transferencia bancaria es de demostración y Stripe se utiliza en modo de pruebas: no se deben realizar pagos reales durante su evaluación.

Google, Gemini, Stripe y el correo SMTP requieren configuración y credenciales propias. La autenticación local está disponible sin Google; las funciones de correo, asistente y tarjeta necesitan sus integraciones correspondientes. El uso de servicios externos está sujeto a las condiciones y cuotas de cada proveedor.

## Documentación complementaria

- [Guía de instalación y validación](GUIA_INSTALACION.md): preparación del entorno, configuración, arranque y pruebas.
- [Base de datos](backend/database/README.md): instalación limpia, migración específica y clasificación de los SQL históricos.
- [Frontend](frontend/README.md): desarrollo local, compilación y comprobación con ESLint.
