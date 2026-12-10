# Scripts SQL de Nexus Games

## Instalación limpia

Usar MySQL 8.4 y una base vacía llamada `nexusgames`. Ejecutar exclusivamente:

1. `01_esquema_definitivo.sql`: nueve tablas, relaciones e índices de la aplicación actual.
2. `02_datos_demo.sql`: dos categorías y seis productos con imágenes versionadas. No crea usuarios ni contraseñas.

Ambos scripts trabajan sobre la base seleccionada por el cliente MySQL; no crean usuarios técnicos ni conceden permisos. En Compose, la imagen de MySQL crea `MYSQL_DATABASE=nexusgames`, crea el usuario indicado por `DB_USER` y le concede permisos sobre esa base con la contraseña `DB_PASSWORD`. La inicialización ejecuta los SQL sobre esa base en el orden de los montajes `01-esquema.sql` y `02-datos-demo.sql`.

Los scripts se ejecutan automáticamente solo cuando MySQL inicializa un directorio de datos vacío. Un volumen existente no se reinicializa ni migra al cambiar los montajes. No repetir estos SQL sobre una base con tablas o datos: no son migraciones idempotentes.

El comentario de procedencia de `02_datos_demo.sql` menciona `init.sql`; ese antecedente está ahora en `historicos/init.sql` y no es una dependencia ejecutable.

## Migración específica

`04_migracion_recuperacion.sql` añade únicamente `recuperaciones_contrasena` a una instalación existente que todavía no tenga esa tabla. Su definición coincide con la del esquema definitivo. Seleccionar la base correcta y comprobar previamente la estructura existente.

Esta migración no transforma una base de datos antigua completa, ni corrige automáticamente una tabla de recuperación existente con una estructura incompatible. Si la tabla ya existe, comparar su definición con el esquema definitivo y preparar una migración específica, fuera de este procedimiento. No ejecutar este archivo después del esquema definitivo.

## Antecedentes conservados

| Archivo | Finalidad histórica |
|---|---|
| `historicos/init.sql` | Primer esquema y datos iniciales del catálogo; carece de campos y tablas posteriores. |
| `historicos/01_autenticacion.sql` | Adaptación del esquema antiguo para Google y sesiones de usuario. |
| `historicos/02_recuperacion.sql` | Primera tabla de recuperación, con el hash como clave primaria. |
| `historicos/recuperacion_contrasena.sql` | Variante posterior de recuperación, diferente de la definición definitiva. |

Estos archivos se conservan sin cambios como referencia. **No ejecutarlos durante una instalación nueva ni ejecutar indiscriminadamente todos los SQL de esta carpeta o sus subcarpetas.** Compose monta solamente los dos scripts de instalación limpia; no monta el directorio completo.

Para configuración, creación de un administrador de demostración y procedimientos separados de instalación local y validación aislada, consultar [GUIA_INSTALACION.md](../../GUIA_INSTALACION.md).
