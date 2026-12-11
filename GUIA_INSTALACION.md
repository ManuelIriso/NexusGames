# Guía de instalación de Nexus Games

Esta guía prepara una instalación local desde una copia nueva del proyecto. Los comandos usan PowerShell en Windows. Los ejemplos reservan el puerto 3000 para Express, el 5173 para Vite, el 3307 para MySQL con Compose (Adminer en 8080) y el 33384 para MySQL en un contenedor independiente. Deben estar libres antes de empezar. Usa datos y credenciales de demostración.

## 1. Requisitos y código fuente

- Instala Node.js 24 mediante el instalador MSI para Windows, que incluye npm. La referencia de este proyecto es Node.js 24.22.0 con npm 11.19.1. Abre otra consola tras instalarlo. [Descargas de Node.js](https://nodejs.org/en/download)
- Instala Docker Desktop, habilita WSL 2 y abre Docker Desktop con el motor de contenedores Linux. Comprueba los requisitos de virtualización si el motor no arranca. [Instalación de Docker Desktop en Windows](https://docs.docker.com/desktop/setup/install/windows-install/)
- Descarga el archivo del repositorio desde GitHub y extráelo en una carpeta nueva, o clona el repositorio con Git. Conserva la estructura de carpetas. El código de administración de imágenes utiliza `frontend/public/productos/`.

Desde la carpeta que contendrá el proyecto, clona el repositorio con una cuenta que disponga de acceso mientras su visibilidad siga siendo privada.

```powershell
git clone https://github.com/ManuelIriso/NexusGames.git NexusGames
Set-Location .\NexusGames
```

Desde la raíz de la copia nueva de `NexusGames`, comprueba los requisitos.

```powershell
node --version
npm.cmd --version
docker version
```

## 2. Instalar dependencias

Los tres directorios tienen un `package-lock.json` en formato 3 y sus dependencias directas coinciden con el manifiesto correspondiente. `npm ci` instala las versiones bloqueadas y sustituye `node_modules` en el directorio donde se ejecuta. Requiere acceso al registro de npm si los paquetes faltan en la caché.

| Directorio | Dependencias principales bloqueadas                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raíz       | `@google/genai` 3.7.0, requiere Node ≥22                                                                                                                                  |
| `backend`  | Express 5.3.0, mysql2 3.24.6, Stripe 23.2.0, Nodemailer 10.6.2 y Google Auth Library 11.3.4. Esta última requiere Node ≥22                                                |
| `frontend` | React 19.3.1, React Router 8.5.1, Vite 8.3.4 y ESLint 10.16.0. React Router requiere Node ≥22.22.0 y Node 24 también satisface los requisitos declarados de Vite y ESLint |

Desde la raíz de `NexusGames`, ejecuta cada instalación en orden. Si alguna falla, detén la instalación y revisa ese paso antes de continuar.

```powershell
npm.cmd ci
Set-Location .\backend
npm.cmd ci
Set-Location ..\frontend
npm.cmd ci
Set-Location ..
```

## 3. Elegir un procedimiento de MySQL

No mezclar puertos, usuarios ni volúmenes. El procedimiento B conserva la instalación aislada verificada anteriormente. La inicialización automática de A se validó satisfactoriamente el **11/12/2026** con un proyecto Compose independiente y un volumen nuevo. Los resultados y el alcance de esta prueba se documentan en la sección 10.

| Procedimiento               | Puerto MySQL del equipo | Usuario de ejemplo | Datos                                      | Adminer                 |
| --------------------------- | ----------------------- | ------------------ | ------------------------------------------ | ----------------------- |
| A: Compose local            | 3307                    | `nexusapp`         | Volumen `mysql_datos` del proyecto Compose | `http://localhost:8080` |
| B: contenedor independiente | 33384                   | `nexus_app`        | Volumen nuevo `${ngMysql}-datos`           | No se crea Adminer      |

### Preparar las plantillas en una copia nueva

Desde la raíz, copiar únicamente si el destino no existe. No sustituir los archivos privados de instalaciones actuales.

```powershell
if (-not (Test-Path -LiteralPath .\backend\.env)) {
    Copy-Item -LiteralPath .\backend\.env.example -Destination .\backend\.env
}
if (-not (Test-Path -LiteralPath .\frontend\.env.local)) {
    Copy-Item -LiteralPath .\frontend\.env.example -Destination .\frontend\.env.local
}
```

Editar localmente `backend/.env`: reemplazar los dos marcadores de contraseña por claves nuevas, distintas y privadas. Las integraciones opcionales quedan vacías hasta configurarlas. `frontend/.env.local` es el nombre usado para la configuración local de Vite; solo contiene el ID público opcional de Google. No colocar secretos en variables `VITE_`.

### 3.A. Instalación local mediante Docker Compose

La plantilla utiliza `DB_HOST=127.0.0.1`, `DB_PORT=3307`, `DB_USER=nexusapp` y `DB_NAME=nexusgames`. Compose obtiene `MYSQL_ROOT_PASSWORD`, `DB_USER` y `DB_PASSWORD` del entorno y de `backend/.env`; las variables exportadas en la terminal tienen precedencia. Usar una terminal sin valores antiguos que sustituyan esa configuración.

`MYSQL_DATABASE` está fijada a `nexusgames` en Compose. El backend debe apuntar a esa misma base. En un volumen vacío, la imagen crea el usuario técnico con la contraseña configurada y permisos sobre esa base. Los SQL no crean credenciales: trabajan sobre la base seleccionada durante la inicialización de MySQL.

```powershell
Set-Location .\backend
docker compose up -d
docker compose ps
docker compose logs --tail 40 mysql
```

Esperar a que MySQL termine su inicialización. La comprobación de salud verifica conectividad del servidor, no sustituye la comprobación de las nueve tablas y los seis productos. Adminer puede arrancar antes de que MySQL esté listo; en ese caso, esperar antes de iniciar sesión.

Compose monta exclusivamente, en modo de solo lectura y en este orden:

1. `database/01_esquema_definitivo.sql` → `/docker-entrypoint-initdb.d/01-esquema.sql`.
2. `database/02_datos_demo.sql` → `/docker-entrypoint-initdb.d/02-datos-demo.sql`.

**Solo se ejecutan automáticamente cuando el directorio de datos está vacío.** Un volumen existente conserva datos, usuarios y contraseñas; cambiar `.env` o los montajes no lo migra ni actualiza sus credenciales. Mantener el mismo nombre de proyecto Compose para acceder a la instalación habitual. No reinicializar ni eliminar volúmenes para arrancar una instalación existente.

Acceso habitual a MySQL, desde `backend`:

```powershell
docker compose exec mysql mysql -u nexusapp -p nexusgames
```

Este comando corresponde a nuestra configuración habitual. El usuario y la base deben coincidir con `DB_USER` y `DB_NAME`; introducir la contraseña de ese usuario cuando se solicite. En Adminer, abrir `http://localhost:8080`, elegir MySQL, servidor `mysql`, usuario `nexusapp`, base `nexusgames` y la misma contraseña. `mysql` es el nombre del servicio dentro de Docker, no el host que utiliza el backend ejecutado en Windows.

Volver a la raíz antes de seguir los comandos de las secciones posteriores:

```powershell
Set-Location ..
```

Si se eligió A, continuar en la sección 4; no ejecutar también B para preparar la misma instalación.

### 3.B. Alternativa verificada: contenedor independiente en 33384

Ejecuta estos pasos desde la raíz de la **copia nueva** de `NexusGames`. Para validar la instalación desde cero, usa este contenedor independiente con un nombre generado y un volumen nuevo. Mantén en la misma terminal la variable `$ngMysql` y conserva su valor para identificar el contenedor. El puerto MySQL solo se publica en la interfaz local. La imagen `mysql:8.4` puede descargarse si falta en el equipo.

Introduce dos contraseñas nuevas y distintas, una para el administrador de MySQL y otra para el usuario técnico de la aplicación. La primera sirve para importar el esquema y promover a la cuenta web. Conserva la segunda para configurar el backend. Docker recibe las variables del proceso sin que las contraseñas se escriban en el comando.

```powershell
$ngMysql = 'nexusgames-mysql-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$env:MYSQL_ROOT_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña nueva de root de MySQL' -AsSecureString)).Password
$env:MYSQL_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña nueva de nexus_app' -AsSecureString)).Password
try {
    docker run --detach --name $ngMysql --publish 127.0.0.1:33384:3306 --mount "type=volume,source=${ngMysql}-datos,target=/var/lib/mysql" --env MYSQL_ROOT_PASSWORD --env MYSQL_PASSWORD --env MYSQL_DATABASE=nexusgames --env MYSQL_USER=nexus_app mysql:8.4 --default-time-zone=+00:00
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar el contenedor nuevo. Revisa Docker y el puerto 33384.' }
} finally {
    Remove-Item Env:MYSQL_ROOT_PASSWORD, Env:MYSQL_PASSWORD
}
docker ps --filter "name=$ngMysql"
docker logs --tail 30 $ngMysql
```

Espera a que concluya la inicialización de MySQL y arranque el servidor definitivo. El contenedor prepara `nexusgames` y concede al usuario técnico acceso a esa base. Los archivos siguientes se copian al contenedor nuevo. Cada importación solicita la contraseña de `root`. Si el primer comando de importación falla, detente antes de ejecutar el segundo. El DDL de MySQL puede dejar tablas ya creadas si se produce un error a mitad de importación.

```powershell
docker cp .\backend\database\01_esquema_definitivo.sql "${ngMysql}:/tmp/nexus-esquema.sql"
docker cp .\backend\database\02_datos_demo.sql "${ngMysql}:/tmp/nexus-demo.sql"
docker exec -it $ngMysql sh -c 'mysql --user=root --password --default-character-set=utf8mb4 --database=nexusgames < /tmp/nexus-esquema.sql'
docker exec -it $ngMysql sh -c 'mysql --user=root --password --default-character-set=utf8mb4 --database=nexusgames < /tmp/nexus-demo.sql'
```

Los únicos scripts para una instalación nueva son `01_esquema_definitivo.sql` y `02_datos_demo.sql`, en ese orden. Los antecedentes `init.sql`, `01_autenticacion.sql`, `02_recuperacion.sql` y `recuperacion_contrasena.sql` se conservan en `backend/database/historicos/` y no se ejecutan. La clasificación y las precondiciones de migración están en [backend/database/README.md](backend/database/README.md). No se necesitan otros SQL ni volcados privados para instalar el proyecto.

## 4. Configurar y arrancar la tienda

Usa `backend/.env`, creado desde la plantilla de la sección 3, sin sobrescribir configuraciones existentes. Para **A (Compose)** conserva `DB_PORT=3307`, `DB_USER=nexusapp` y la contraseña elegida para ese usuario. Para **B (contenedor independiente)** adapta ese archivo como en el ejemplo siguiente, con `DB_PORT=33384`, `DB_USER=nexus_app` y la contraseña elegida en 3.B. Conserva `PORT=3000` porque el proxy de Vite reenvía `/api` a ese puerto. No copies el ejemplo B sobre la configuración A. Guarda el archivo localmente y fuera del control de versiones.

```dotenv
NODE_ENV=development
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=33384
DB_USER=nexus_app
DB_PASSWORD="CONTRASENA_LOCAL_DE_NEXUS_APP"
DB_NAME=nexusgames
FRONTEND_URL=http://localhost:5173
```

Esas variables bastan para arrancar la tienda con MySQL y probar catálogo, registro, sesiones locales, administración y transferencia de demostración. Las credenciales de Stripe, Gemini, Google y correo se añaden solo para probar su integración.

Terminal del backend, inicialmente en la raíz de `NexusGames`.

```powershell
Set-Location .\backend
npm.cmd start
```

Terminal del frontend, inicialmente en la raíz de `NexusGames`.

```powershell
Set-Location .\frontend
npm.cmd run dev -- --host localhost --port 5173 --strictPort
```

Abre `http://localhost:5173`. Usa ese mismo origen para la sesión y las integraciones. Si ya hay otro backend o frontend ocupando los puertos, cierra únicamente el proceso de aplicación que controles antes de iniciar la copia de validación.

## 5. Crear un administrador de demostración

1. Desde `http://localhost:5173/registro` crea una cuenta nueva con una contraseña privada y única. Puedes usar `admin-demo@example.test` como correo ficticio de ejemplo para acceso local.
2. Entra al cliente de la base elegida: para **A**, desde `backend`, usa `docker compose exec mysql mysql -u nexusapp -p nexusgames` con la contraseña de `nexusapp`. Para **B**, desde la raíz, usa el comando siguiente con la contraseña de `root`. No ejecutes ambas variantes.
3. En el cliente MySQL, comprueba la base seleccionada y el usuario exacto antes de promoverlo. Sustituye el correo si elegiste otro. El cambio debe afectar a una sola cuenta.

```powershell
docker exec -it $ngMysql mysql --user=root --password --database=nexusgames
```

```sql
SELECT DATABASE();
SELECT id, email, rol FROM usuarios WHERE email = 'admin-demo@example.test';

START TRANSACTION;
UPDATE usuarios SET rol = 'admin'
WHERE email = 'admin-demo@example.test' AND rol = 'cliente';
SELECT ROW_COUNT() AS cuentas_actualizadas;
```

Confirma con `COMMIT;` si se ha actualizado exactamente la cuenta prevista. En otro caso, ejecuta `ROLLBACK;` y verifica el correo y la base seleccionada. Sal con `exit`, cierra sesión en la tienda, inicia sesión con esa cuenta y comprueba `/admin`. Los scripts de demostración no crean cuentas ni contraseñas.

## 6. Configurar integraciones opcionales

Reinicia el proceso correspondiente después de cambiar su archivo de entorno. Usa cuentas y credenciales de pruebas.

- **Stripe.** En `backend/.env`, establece `STRIPE_SECRET_KEY=CLAVE_SECRETA_DE_PRUEBAS` con una clave que empiece por `sk_test_`. Mantén `FRONTEND_URL=http://localhost:5173` para el retorno de Checkout. Instala Stripe CLI aparte. Desde una terminal en la raíz de `NexusGames`, inicia sesión, activa el reenvío y copia el secreto que imprime a `STRIPE_WEBHOOK_SECRET=SECRETO_DEL_LISTENER` en `backend/.env`. Reinicia Express y deja el listener abierto durante las compras de prueba.

  ```powershell
  stripe login
  stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded --forward-to http://localhost:3000/api/stripe/webhook
  ```

- **Gemini.** Añade `GEMINI_API_KEY=CLAVE_PRIVADA_DE_GEMINI` y `GEMINI_MODEL=MODELO_DISPONIBLE_EN_TU_CUENTA` a `backend/.env`. Reinicia Express y prueba una consulta sobre los productos instalados. La integración consume cuota del proveedor. El modelo debe ser compatible con generación de contenido y estar disponible en tu cuenta; puede ser necesario cambiar `GEMINI_MODEL` y reiniciar el backend por disponibilidad o saturación del proveedor. No hay un modelo fijo garantizado. Un 503 del proveedor puede ser temporal; la cuota de Google es independiente de los límites internos.
- **Correo.** Añade `SMTP_HOST=HOST_SMTP`, `SMTP_PORT=587`, `SMTP_USER=USUARIO_SMTP`, `SMTP_PASS=CONTRASENA_SMTP` y `SMTP_FROM=REMITENTE_AUTORIZADO` a `backend/.env`. Mantén `FRONTEND_URL`. Usa el puerto que indique el proveedor. El router usa TLS directo en 465 y exige STARTTLS en otros puertos. Para la prueba, registra una cuenta de contraseña local con un buzón de pruebas accesible.
- **Google.** Configura un cliente OAuth de tipo aplicación web y autoriza el origen exacto `http://localhost:5173`. Pon el mismo identificador en `GOOGLE_CLIENT_ID=ID_DEL_CLIENTE_WEB` de `backend/.env` y `VITE_GOOGLE_CLIENT_ID=ID_DEL_CLIENTE_WEB` de `frontend/.env.local`. Reinicia Express y Vite. El navegador recibe el ID público del cliente y el backend verifica la credencial contra ese mismo ID.

El webhook `POST /api/stripe/webhook` verifica la firma sobre el cuerpo HTTP original. Procesa `checkout.session.completed` y `checkout.session.async_payment_succeeded`: vuelve a consultar la sesión, exige `payment_status=paid` y que exista la sesión local antes de finalizar. Comparte la finalización con el retorno del navegador para evitar duplicar el pedido y el descuento de stock. Otros eventos no generan pedidos. La cancelación administrativa no realiza un reembolso en Stripe. No usar claves ni pagos reales.

## 7. Validar el procedimiento B: contenedor independiente

Usa la copia nueva y el contenedor creados en los pasos anteriores. La validación necesita Docker Desktop, acceso a las dependencias y puertos libres. Crea un contenedor, un volumen, una base con catálogo y registros de prueba. Google, Stripe, Gemini y el correo requieren sus propias credenciales y pueden generar actividad en sus sistemas de pruebas. Ejecuta las operaciones sobre Docker y MySQL únicamente tras la autorización correspondiente.

Desde la raíz, en la terminal que conserva `$ngMysql`, abre MySQL con el usuario técnico y su contraseña. Estas consultas muestran metadatos y datos de demostración.

```powershell
docker exec -it $ngMysql mysql --user=nexus_app --password --default-character-set=utf8mb4 --database=nexusgames
```

```sql
SELECT DATABASE(), VERSION(), @@foreign_key_checks;
SHOW TABLES;

SELECT table_name, column_name, column_type, is_nullable, column_default, extra
FROM information_schema.columns
WHERE table_schema = DATABASE()
ORDER BY table_name, ordinal_position;

SELECT table_name, column_name, referenced_table_name, referenced_column_name
FROM information_schema.key_column_usage
WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL
ORDER BY table_name, column_name;

SHOW INDEX FROM recuperaciones_contrasena;
SHOW INDEX FROM sesiones_pago_stripe;

SELECT c.nombre AS categoria, COUNT(p.id) AS productos
FROM categorias AS c
LEFT JOIN productos AS p ON p.categoria_id = c.id
GROUP BY c.id, c.nombre;

START TRANSACTION;
INSERT INTO productos (categoria_id, nombre, precio)
VALUES (-1, 'Comprobación de integridad', 1.00);
ROLLBACK;
```

Espera nueve tablas, comprobaciones de claves activas y dos categorías con tres productos cada una. Busca `usuarios.rol`, `usuarios.google_sub`, `pedidos.estado_pago`, los hashes de invitado y los campos de sesiones y recuperación. Deben aparecer siete relaciones foráneas. El último `INSERT` debe fallar por la clave foránea. Ejecuta `ROLLBACK` aunque haya fallado, para cerrar la transacción. Si el `INSERT` se acepta, considera fallida la validación del esquema.

Con ambos procesos en ejecución, desde una tercera terminal situada en la raíz de `NexusGames`, comprueba la API directa y el proxy de Vite.

```powershell
Invoke-RestMethod http://localhost:3000/api/saludo
(Invoke-RestMethod http://localhost:5173/api/productos).Count
```

El saludo verifica Express y el catálogo a través del proxy debe devolver seis productos. Continúa en el navegador:

| Recorrido                   | Evidencia esperada                                                                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo y navegación       | Tres productos en cada categoría, con imágenes cargadas.                                                                                                                                                                                                                              |
| Registro e inicio de sesión | Alta mediante la web, perfil accesible tras iniciar sesión y redirección al cerrar sesión. Registrar cuentas ficticias.                                                                                                                                                               |
| Administración              | Acceso con la cuenta promovida y restricción con una cuenta cliente.                                                                                                                                                                                                                  |
| Recuperación | NG-B03 y NG-B04 corregidas. La implementación actual establece una caducidad de 30 minutos, una espera mínima de 2 minutos entre solicitudes de una misma cuenta, la invalidación de enlaces anteriores al emitir uno nuevo, el uso único del token y la revocación de sesiones al restablecer la contraseña. El desarrollador confirma las pruebas funcionales de recepción del correo, restablecimiento, rechazo de enlace reutilizado y autenticación con la nueva contraseña. Los escenarios específicos de fallo SMTP y concurrencia no se han validado expresamente; estos resultados no verifican cada condición temporal ni la revocación de sesiones por separado. |
| Pedidos y existencias       | Crear una transferencia ficticia. Registrar el ID del pedido, su pago pendiente y el stock anterior y posterior. Confirmar el pago desde administración y comprobar que no se vuelve a descontar stock. Cancelar otro pedido pendiente de prueba para comprobar una única reposición. |
| Stripe en pruebas           | Completar una compra con tarjeta de pruebas y Stripe CLI abierto. Comprobar el evento recibido, el pedido pagado y un solo descuento de stock. Repetir como invitado y como cliente para cubrir ambas asociaciones.                                                                   |
| Gemini y Google             | Consultar el catálogo y realizar una pregunta de seguimiento. Iniciar sesión con la cuenta Google de pruebas y comprobar el perfil.                                                                                                                                                   |

Desde el cliente MySQL de la instancia aislada se pueden contrastar pedidos, existencias y el registro de Stripe sin mostrar credenciales ni datos de contacto.

```sql
SELECT id, stock FROM productos ORDER BY id;
SELECT id, metodo_pago, estado, estado_pago FROM pedidos ORDER BY id;
SELECT pedido_id, producto_id, cantidad FROM lineas_pedido ORDER BY pedido_id, producto_id;
SELECT COUNT(*) AS sesiones_con_resultado FROM sesiones_pago_stripe WHERE resultado IS NOT NULL;
```

Al finalizar, detén los procesos de la copia de pruebas con Ctrl+C. Puedes detener únicamente el contenedor nuevo desde la terminal original con `docker stop $ngMysql`. Los datos se mantienen en el volumen con nombre de esa instancia. Si se necesita otra validación desde cero, repite el paso 3.B para disponer de un contenedor y un volumen nuevos. La eliminación de recursos queda fuera de este procedimiento.

## 8. Instalaciones existentes y migraciones

No ejecutar el esquema definitivo sobre una base existente ni importar todos los SQL por orden alfabético. Consultar [la clasificación de scripts](backend/database/README.md).

`04_migracion_recuperacion.sql` solo crea la tabla de recuperación cuando no existe. No actualiza una base antigua completa ni corrige una tabla de recuperación ya creada con otra estructura. Una instalación antigua que carezca de otros campos necesita una revisión y migración específica, fuera de estos pasos. El cambio de montajes de Compose no ejecuta migraciones sobre `mysql_datos`.

No se incluyen copias privadas, archivos de entorno locales, dependencias instaladas ni `dist` en la entrega de fuentes. Conservar los tres manifiestos y lockfiles y las imágenes públicas: la administración utiliza `frontend/public/productos/`. Las reglas de Git no filtran automáticamente un ZIP creado a partir de toda la carpeta local.

## 9. Comprobaciones funcionales y limitaciones conocidas

Las correcciones seleccionadas han superado las comprobaciones básicas anteriores. La validación aislada de Compose del 11/12/2026 verifica el arranque limpio de MySQL y Adminer dentro del alcance de la sección 10. Es independiente de las pruebas anteriores de instalación y funcionamiento del frontend y backend y no constituye una nueva regresión de la aplicación ni de sus integraciones. Ejecutar los recorridos siguientes solo sobre datos de prueba y tras autorizar su validación.

### Revisión final del backend del 11/12/2026

Se eliminó `backend/src/routes/recuperacionRoutes.js` y se retiraron su importación y registro de `server.js`. Se conserva `passwordRecoveryRoutes.js` intacto como implementación definitiva. Se eliminó el middleware `express.json` duplicado, manteniendo el webhook de Stripe con `express.raw` antes del parser JSON global. También se corrigió `main` en `backend/package.json` a `src/server.js`, sin actualizar dependencias ni modificar el lockfile.

En pruebas HTTP aisladas se compararon ocho casos antes y después de la limpieza, con resultados idénticos: JSON y cookies, JSON malformado, límite del cuerpo JSON, los dos endpoints de recuperación con entrada inválida y tres casos del webhook (conservación de bytes, cuerpo no válido como JSON y límite de tamaño). Se utilizó Express real y el router definitivo, con dobles de prueba para el webhook y los demás routers y con acceso a SQL y SMTP bloqueado. Estas pruebas verifican el procesamiento original del cuerpo, pero no validan por sí solas la firma real de Stripe ni el flujo completo de recuperación.

El desarrollador ha confirmado ocho pruebas funcionales manuales superadas: arranque del backend, catálogo, inicio de sesión, recepción del correo de recuperación, restablecimiento de contraseña, rechazo de enlace reutilizado, autenticación con la nueva contraseña y pago de prueba mediante Stripe con recepción del webhook. Estos resultados se documentan a partir de su confirmación; no son nuevas ejecuciones realizadas durante esta actualización documental. Los escenarios específicos de fallo SMTP y concurrencia siguen sin validación expresa.

### Recorridos de comprobación y limitaciones

| Área                       | Comprobación esperada                                                                                                                                                                                                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existencias                | Añadir unidades hasta el límite; no permitir superarlo. El servidor comprueba stock al confirmar pedidos.                                                                                                                                                                           |
| Transiciones de pedidos    | Pendiente → en preparación → enviado → entregado; cancelación solo desde pendiente o en preparación. Entregado y cancelado son finales. Repetir estado no repone stock; transferencias requieren confirmar pago antes de tramitar.                                                  |
| Recuperación de contraseña | Probar con cuenta local y buzón de pruebas: validaciones, caducidad y uso único del enlace. No cambiar una cuenta importante.                                                                                                                                                       |
| Categorías                 | Verificar listado único, incluidas categorías vacías, y coherencia de los selectores de productos.                                                                                                                                                                                  |
| Gemini                     | Cinco solicitudes por minuto e IP y presupuesto diario global de 50 llamadas iniciadas. Las peticiones inválidas no gastan el presupuesto diario; una llamada iniciada lo consume aunque falle. Los contadores son por proceso, se pierden al reiniciar y el día se calcula en UTC. |
| Catálogo                   | Bloquear temporalmente la consulta en DevTools y restaurarla; cambiar de ruta debe recuperar el catálogo sin errores antiguos. Distinguir vacío de error en inicio y categorías.                                                                                                    |
| Carrito almacenado         | En un perfil de navegador desechable, comprobar JSON malformado, valores no-array y arrays mixtos. Conservar unidades válidas, precios y cantidades, incluidos productos agotados sujetos al control de stock actual.                                                               |
| Acceso desde checkout      | Iniciar sesión con contraseña y, si está configurado, Google; regresar al checkout conservando el carrito. Desde cabecera se mantiene el destino habitual al perfil. Continúa disponible la compra como invitado.                                                                   |
| HTML                       | Idioma `es` y un único `main` en recuperación y restablecimiento; mismos formularios y apariencia.                                                                                                                                                                                  |

Limitaciones de instalación: puertos libres, Docker Desktop operativo y conectividad para descargar imágenes y paquetes. Las imágenes se mantienen en `mysql:8.4` y `adminer:latest`; no se han fijado nuevos digests ni actualizado versiones. `latest` puede resolver una imagen distinta en otro momento. El proxy `/api` descrito es el servidor de desarrollo de Vite; esta guía no configura un despliegue de producción ni un servidor para `dist`.

Las integraciones requieren credenciales propias de pruebas. Sin Google, continúa el acceso local; sin SMTP no se envían correos de recuperación; sin Gemini el asistente no responde; sin Stripe de pruebas no funciona el pago con tarjeta. Las cookies locales usan `NODE_ENV=development`; un despliegue HTTPS de producción requiere su configuración específica. Los datos no confirmados del formulario de invitado no se prometen persistentes al salir al login; el carrito sí se conserva.

## 10. Validación satisfactoria de Compose con recursos independientes

**Realizada satisfactoriamente el 11/12/2026: 16 comprobaciones superadas**, sobre el commit `ceff1de83e0238bf46d15c44263a5b42109aff7e`. Se utilizó el proyecto `ng-validacion-fd976ac44897`, con credenciales exclusivas de demostración, puertos locales `33385` y `18081` y un volumen nuevo. La copia temporal de Compose solo cambió esos puertos; los dos SQL se copiaron sin cambios y se montaron en modo de solo lectura. Se utilizaron imágenes disponibles localmente con `--pull never`, sin consumir servicios externos ni realizar pagos.

La prueba se ejecutó con **MySQL 8.4.13**, **Docker Compose 5.7.1** y Docker Engine 29.9.3. Las etiquetas `mysql:8.4` y `adminer:latest` siguen sin fijarse por digest, por lo que este resultado corresponde a las imágenes utilizadas, cuyos identificadores se conservaron en las evidencias.

| N.º | Comprobación                                      | Resultado obtenido                                                                                                                                                            |
| --- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Configuración definitiva de Compose               | Original y copia aislada válidos mediante `config --quiet`.                                                                                                                   |
| 2   | Plantillas de variables de entorno                | Verificadas `backend/.env.example` y `frontend/.env.example`, sin leer los `.env` privados.                                                                                   |
| 3   | Instancia aislada y volumen nuevo                 | Proyecto independiente y volumen creado desde cero, sin reutilizar el habitual.                                                                                               |
| 4   | Ejecución automática del esquema                  | Confirmada en los logs para `01-esquema.sql`.                                                                                                                                 |
| 5   | Ejecución automática del catálogo                 | Confirmada en los logs para `02-datos-demo.sql`, después del esquema.                                                                                                         |
| 6   | Salud de MySQL                                    | Estado `healthy` antes y después del reinicio.                                                                                                                                |
| 7   | Tablas                                            | 9 tablas base.                                                                                                                                                                |
| 8   | Campos                                            | 70 campos, con sus definiciones consultadas.                                                                                                                                  |
| 9   | Claves primarias                                  | 9 restricciones `PRIMARY KEY`.                                                                                                                                                |
| 10  | Claves foráneas                                   | 7 restricciones y sus relaciones verificadas; `foreign_key_checks=1`.                                                                                                         |
| 11  | Categorías de demostración                        | 2: Juegos de mesa y Merchandising.                                                                                                                                            |
| 12  | Productos de demostración                         | 6, distribuidos en 3 por categoría.                                                                                                                                           |
| 13  | Disponibilidad de Adminer                         | HTTP 200 y formulario presente en `http://127.0.0.1:18081`.                                                                                                                   |
| 14  | Reinicio aislado                                  | Parada y arranque exclusivos del proyecto de validación.                                                                                                                      |
| 15  | Persistencia sin duplicaciones                    | Consultas y volcado completo idénticos antes y después; los SQL no volvieron a ejecutarse.                                                                                    |
| 16  | Integridad del entorno habitual y del repositorio | Contenedores habituales sin cambios en identidad, arranque, reinicios, montajes y puertos; 122 archivos versionados con SHA-256 idéntico y Git limpio al finalizar la prueba. |

Esta validación cubre la instalación limpia de MySQL y Adminer y la persistencia del esquema y catálogo. Se mantiene diferenciada de las pruebas anteriores de instalación y funcionamiento del frontend y backend: no se arrancaron sus procesos ni se repitieron sus recorridos funcionales o integraciones externas. No se detectaron fallos funcionales de inicialización o persistencia. Las incidencias operativas de permisos, ejecución de PowerShell y captura de logs se resolvieron en el entorno de validación, sin modificar el proyecto.

Al terminar la prueba se detuvieron los servicios aislados y se conservó el volumen, pendiente de autorización para retirarlo. Las evidencias se guardaron en un directorio de evidencias situado fuera del repositorio. Cualquier archivo de credenciales, incluido `.env.validation`, queda excluido de la entrega.

Tras aceptar los resultados y autorizar expresamente la retirada, el 11/12/2026 se eliminaron exclusivamente los dos contenedores, la red `ng-validacion-fd976ac44897_default` y el volumen `ng-validacion-fd976ac44897_mysql_datos`. Se comprobaron previamente sus identificadores, nombres, etiquetas de pertenencia al proyecto y el uso del volumen. Las evidencias se conservaron; los contenedores habituales y `backend_mysql_datos` permanecieron intactos. No quedan recursos Docker de ese proyecto temporal.

### Procedimiento para repetir la validación

Los pasos siguientes preparan una nueva prueba independiente; no reutilizar los recursos de una ejecución anterior. Este procedimiento valida el esquema automático sin reutilizar el proyecto, puertos, credenciales ni volumen habituales. No arranca el backend ni realiza una regresión funcional.

Usar una terminal PowerShell nueva desde la raíz del proyecto. Los puertos de prueba serán MySQL `33385` y Adminer `18081`; comprobar que están libres. Se copia únicamente Compose y los dos SQL públicos a una carpeta temporal nueva. No se copian archivos privados. Se utiliza un nombre de proyecto aleatorio y un usuario ficticio distinto de los procedimientos A y B.

```powershell
$ngProyectoValidacion = 'ng-validacion-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$ngDirectorioValidacion = Join-Path ([System.IO.Path]::GetTempPath()) $ngProyectoValidacion
if (Test-Path -LiteralPath $ngDirectorioValidacion) { throw 'El directorio ya existe. Genera otro nombre.' }
if (Get-NetTCPConnection -State Listen -LocalPort 33385,18081 -ErrorAction SilentlyContinue) {
    throw 'Los puertos de validación están ocupados. No detener servicios existentes.'
}
foreach ($ngVariable in @('MYSQL_ROOT_PASSWORD','DB_USER','DB_PASSWORD')) {
    if (Test-Path "Env:$ngVariable") { throw 'Usa una terminal sin variables de MySQL exportadas.' }
}
New-Item -ItemType Directory -Path (Join-Path $ngDirectorioValidacion 'database') | Out-Null
Copy-Item -LiteralPath .\backend\database\01_esquema_definitivo.sql -Destination (Join-Path $ngDirectorioValidacion 'database')
Copy-Item -LiteralPath .\backend\database\02_datos_demo.sql -Destination (Join-Path $ngDirectorioValidacion 'database')
$ngComposeValidacion = (Get-Content -Raw -LiteralPath .\backend\compose.yaml).Replace('127.0.0.1:3307:3306','127.0.0.1:33385:3306').Replace('127.0.0.1:8080:8080','127.0.0.1:18081:8080')
$ngRutaCompose = Join-Path $ngDirectorioValidacion 'compose.yaml'
$ngRutaEntorno = Join-Path $ngDirectorioValidacion '.env.validation'
[System.IO.File]::WriteAllText($ngRutaCompose, $ngComposeValidacion)
```

Introducir dos contraseñas desechables nuevas, diferentes y ajenas a las instalaciones actuales. Para evitar ambigüedades de interpolación en este archivo de prueba, usar al menos 16 caracteres alfanuméricos. No se imprimen ni se incluyen en el repositorio.

```powershell
$ngClaveRoot = [System.Net.NetworkCredential]::new('', (Read-Host 'Clave desechable de root para validación' -AsSecureString)).Password
$ngClaveApp = [System.Net.NetworkCredential]::new('', (Read-Host 'Clave desechable de nexusvalidacion' -AsSecureString)).Password
try {
    if ($ngClaveRoot -notmatch '^[A-Za-z0-9]{16,}$' -or $ngClaveApp -notmatch '^[A-Za-z0-9]{16,}$' -or $ngClaveRoot -eq $ngClaveApp) {
        throw 'Usa dos claves desechables diferentes de al menos 16 caracteres alfanuméricos.'
    }
    [System.IO.File]::WriteAllLines($ngRutaEntorno, @(
        "MYSQL_ROOT_PASSWORD=$ngClaveRoot",
        'DB_USER=nexusvalidacion',
        "DB_PASSWORD=$ngClaveApp"
    ))
} finally {
    Remove-Variable ngClaveRoot,ngClaveApp -ErrorAction SilentlyContinue
}
```

Detenerse ante cualquier error antes de continuar. Conservar las claves de prueba para entrar al cliente y Adminer. La copia temporal contiene credenciales privadas de esta validación y no debe compartirse ni añadirse a la entrega.

```powershell
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion config --services
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion up -d --wait --wait-timeout 180
if ($LASTEXITCODE -ne 0) { throw 'La inicialización falló; revisar únicamente los recursos de validación.' }
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion ps
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion logs --tail 60 mysql
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion exec mysql mysql -u nexusvalidacion -p nexusgames
```

En MySQL comprobar, sin modificar datos:

```sql
SELECT DATABASE(), CURRENT_USER();
SHOW TABLES;
SELECT COUNT(*) AS tablas FROM information_schema.tables WHERE table_schema = DATABASE();
SELECT COUNT(*) AS relaciones FROM information_schema.table_constraints
WHERE constraint_schema = DATABASE() AND constraint_type = 'FOREIGN KEY';
SELECT COUNT(*) AS categorias FROM categorias;
SELECT COUNT(*) AS productos FROM productos;
SHOW GRANTS FOR CURRENT_USER();
```

Esperar nueve tablas, siete relaciones, dos categorías y seis productos. Verificar los campos del esquema definitivo con las consultas de la sección 7. En Adminer, abrir `http://localhost:18081`, servidor `mysql`, usuario `nexusvalidacion`, base `nexusgames` y su contraseña desechable.

Compose no contiene `container_name`, `name` global ni nombre físico fijo para el volumen. `mysql_datos` es el nombre lógico; con `-p` se espera el volumen `${ngProyectoValidacion}_mysql_datos`. Los servicios `mysql` y `adminer` quedan dentro de ese proyecto. Los conflictos posibles son reutilizar el mismo proyecto o los puertos: el nombre aleatorio y los puertos alternativos evitan interferir con 3307/8080 y con el contenedor de 33384.

Para comprobar persistencia, salir del cliente, detener y volver a arrancar solo este proyecto; repetir los recuentos, que deben permanecer iguales y sin reinicialización de los SQL:

```powershell
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion stop
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion start --wait
docker compose --env-file $ngRutaEntorno -f $ngRutaCompose -p $ngProyectoValidacion exec mysql mysql -u nexusvalidacion -p nexusgames
```

Al terminar, usar `stop` con los mismos argumentos para detener únicamente el proyecto de validación. No eliminar contenedores, volúmenes ni la instalación habitual; la retirada posterior de recursos de prueba requiere una decisión separada. Registrar el nombre del proyecto y la carpeta temporal para identificarlos.
