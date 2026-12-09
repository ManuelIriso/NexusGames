# Guía de instalación de Nexus Games

Esta guía prepara una instalación local desde una copia nueva del proyecto. Los comandos usan PowerShell en Windows. Los ejemplos reservan el puerto 3000 para Express, el 5173 para Vite y el 33384 para MySQL. Deben estar libres antes de empezar. Usa datos y credenciales de demostración.

## 1. Requisitos y código fuente

- Instala Node.js 24 mediante el instalador MSI para Windows, que incluye npm. La referencia de este proyecto es Node.js 24.22.0 con npm 11.19.1. Abre otra consola tras instalarlo. [Descargas de Node.js](https://nodejs.org/en/download)
- Instala Docker Desktop, habilita WSL 2 y abre Docker Desktop con el motor de contenedores Linux. Comprueba los requisitos de virtualización si el motor no arranca. [Instalación de Docker Desktop en Windows](https://docs.docker.com/desktop/setup/install/windows-install/)
- Descarga el archivo del repositorio desde GitHub y extráelo en una carpeta nueva, o clona el repositorio con Git. Conserva la estructura de carpetas. El código de administración de imágenes utiliza `frontend/public/productos/`.

Desde la carpeta que contendrá el proyecto, si optas por Git, sustituye el marcador por la URL del repositorio autorizado.

```powershell
git clone "URL_DEL_REPOSITORIO" NexusGames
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

| Directorio | Dependencias principales bloqueadas |
|---|---|
| Raíz | `@google/genai` 3.7.0, requiere Node ≥22 |
| `backend` | Express 5.3.0, mysql2 3.24.6, Stripe 23.2.0, Nodemailer 10.6.2 y Google Auth Library 11.3.4. Esta última requiere Node ≥22 |
| `frontend` | React 19.3.1, React Router 8.5.1, Vite 8.3.4 y ESLint 10.13.0. React Router requiere Node ≥22.22.0 y Node 24 también satisface los requisitos declarados de Vite y ESLint |

Desde la raíz de `NexusGames`, ejecuta cada instalación en orden. Si alguna falla, detén la instalación y revisa ese paso antes de continuar.

```powershell
npm.cmd ci
Set-Location .\backend
npm.cmd ci
Set-Location ..\frontend
npm.cmd ci
Set-Location ..
```

## 3. Crear una instancia MySQL e importar los scripts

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

Los únicos scripts para una instalación nueva son `01_esquema_definitivo.sql` y `02_datos_demo.sql`, en ese orden. `init.sql`, `01_autenticacion.sql`, `02_recuperacion.sql` y `recuperacion_contrasena.sql` quedan como antecedentes. `03_pagos_stripe.sql` era una migración para una base previa. Se conserva como referencia, al igual que `esquema_actual_revision.sql` cuando esté disponible.

## 4. Configurar y arrancar la tienda

En la **copia nueva**, crea `backend/.env` con estos valores. Sustituye el marcador por la contraseña nueva de `nexus_app`. Guarda el archivo localmente y fuera del control de versiones. Conserva `PORT=3000` porque el proxy de Vite del repositorio reenvía `/api` a ese puerto.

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
2. En la terminal de Docker, desde la raíz de `NexusGames`, entra al contenedor recién creado. La contraseña solicitada es la de `root`.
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
  stripe listen --forward-to http://localhost:3000/api/stripe/webhook
  ```

- **Gemini.** Añade `GEMINI_API_KEY=CLAVE_PRIVADA_DE_GEMINI` y `GEMINI_MODEL=MODELO_DISPONIBLE_EN_TU_CUENTA` a `backend/.env`. Reinicia Express y prueba una consulta sobre los productos instalados. La integración consume cuota del proveedor.
- **Correo.** Añade `SMTP_HOST=HOST_SMTP`, `SMTP_PORT=587`, `SMTP_USER=USUARIO_SMTP`, `SMTP_PASS=CONTRASENA_SMTP` y `SMTP_FROM=REMITENTE_AUTORIZADO` a `backend/.env`. Mantén `FRONTEND_URL`. Usa el puerto que indique el proveedor. El router usa TLS directo en 465 y exige STARTTLS en otros puertos. Para la prueba, registra una cuenta de contraseña local con un buzón de pruebas accesible.
- **Google.** Configura un cliente OAuth de tipo aplicación web y autoriza el origen exacto `http://localhost:5173`. Pon el mismo identificador en `GOOGLE_CLIENT_ID=ID_DEL_CLIENTE_WEB` de `backend/.env` y `VITE_GOOGLE_CLIENT_ID=ID_DEL_CLIENTE_WEB` de `frontend/.env.local`. Reinicia Express y Vite. El navegador recibe el ID público del cliente y el backend verifica la credencial contra ese mismo ID.

## 7. Validar la instalación aislada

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

| Recorrido | Evidencia esperada |
|---|---|
| Catálogo y navegación | Tres productos en cada categoría, con imágenes cargadas. |
| Registro e inicio de sesión | Alta mediante la web, perfil accesible tras iniciar sesión y redirección al cerrar sesión. Registrar cuentas ficticias. |
| Administración | Acceso con la cuenta promovida y restricción con una cuenta cliente. |
| Recuperación | Con SMTP de pruebas, recibir el enlace, abrirlo, cambiar la contraseña y comprobar que la anterior se rechaza. Los fallos de envío y la sustitución de enlaces siguen sujetos a las incidencias NG-B03 y NG-B04. |
| Pedidos y existencias | Crear una transferencia ficticia. Registrar el ID del pedido, su pago pendiente y el stock anterior y posterior. Confirmar el pago desde administración y comprobar que no se vuelve a descontar stock. Cancelar otro pedido pendiente de prueba para comprobar una única reposición. |
| Stripe en pruebas | Completar una compra con tarjeta de pruebas y Stripe CLI abierto. Comprobar el evento recibido, el pedido pagado y un solo descuento de stock. Repetir como invitado y como cliente para cubrir ambas asociaciones. |
| Gemini y Google | Consultar el catálogo y realizar una pregunta de seguimiento. Iniciar sesión con la cuenta Google de pruebas y comprobar el perfil. |

Desde el cliente MySQL de la instancia aislada se pueden contrastar pedidos, existencias y el registro de Stripe sin mostrar credenciales, cotizaciones ni datos de contacto.

```sql
SELECT id, stock FROM productos ORDER BY id;
SELECT id, metodo_pago, estado, estado_pago FROM pedidos ORDER BY id;
SELECT pedido_id, producto_id, cantidad FROM lineas_pedido ORDER BY pedido_id, producto_id;
SELECT COUNT(*) AS sesiones_con_resultado FROM sesiones_pago_stripe WHERE resultado IS NOT NULL;
```

Al finalizar, detén los procesos de la copia de pruebas con Ctrl+C. Puedes detener únicamente el contenedor nuevo desde la terminal original con `docker stop $ngMysql`. Los datos se mantienen en el volumen con nombre de esa instancia. Si se necesita otra validación desde cero, repite el paso 3 para disponer de un contenedor y un volumen nuevos. La eliminación de recursos queda fuera de este procedimiento.

