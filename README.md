# Nexo Gestión

Objetivo y alcance: [PROJECT_VISION.md](PROJECT_VISION.md). Manual de usuario: [MANUAL-DE-USO.md](MANUAL-DE-USO.md). Guía técnica: [AGENTS.md](AGENTS.md).

Aplicación para personas, equipos y actividades. La cuenta de trabajo da acceso a los datos compartidos de la organización. También se puede abrir un espacio personal sin cuenta o explorar una simulación con ejemplos.

Publicación: https://nexo-gestion-topaz.vercel.app

## Acceso inicial

**Espacio en la nube:** elige «Crear una cuenta», define un nombre de usuario y una contraseña y crea tu espacio. Vuelve a entrar con esas credenciales desde cualquier dispositivo.

**Recuperación de contraseña:** con el servicio de correo habilitado, vincula tu buzón en Configuración → Correo de recuperación y confirma el enlace. Después puedes usar «Olvidé mi contraseña» con tu usuario o correo de acceso y el buzón verificado. Se conserva el nombre de usuario y se mantienen los espacios vinculados a la cuenta.

Desde **Usuarios**, el titular selecciona un equipo y un rol y genera un enlace privado de un solo uso, válido por siete días. El invitado puede usar su cuenta o crear una y aceptar. **Mis espacios** permite alternar entre el propio y los compartidos. El titular puede revocar enlaces pendientes y retirar acceso de miembros. El acceso se concede a un equipo por invitado. Las copias automáticas existentes corresponden a la organización original.

**Espacio personal:** desde la portada, pulsa «Abrir espacio personal». Empieza con el equipo y la zona General, sin contactos ni actividades. Los datos quedan en el navegador y se pueden consultar al volver a abrir el espacio en el mismo dispositivo y perfil. Los datos no se sincronizan ni se incluyen en las copias de la organización. Exporta los CSV antes de cambiar de navegador, borrar los datos del sitio o cerrar una sesión privada.

Las credenciales iniciales están en `.nexo-access.txt`, excluido de Git. La cuenta inicial usa `adminnexo@example.invalid` como identificador. El titular puede actualizar la contraseña en Configuración → Cambiar acceso y vincular un buzón real desde Correo de recuperación.

## Desarrollo

Node 22.12 o superior. Ejecutar `npm ci` y `npm run dev`. Para compilar: `npm run build`.

La migración `database/cloud_workspaces.sql` crea tablas y políticas separadas para los espacios en la nube. El registro usa la función `supabase/functions/nexo-signup`, que crea identidades de una zona reservada sin cambiar la configuración de autenticación de las cuentas de trabajo. La capacidad pública de registro tiene un límite compartido de 100 intentos por hora. `tests/cloud_workspaces.sql` prueba aislamiento, roles, consumo de enlaces y revocación en una transacción reversible. `tests/ui/cloud.spec.js` prueba el flujo publicado con dos cuentas temporales y requiere un `TEST_CLOUD_PREFIX` único y `TEST_BASE_URL`. Elimina las cuentas de prueba y sus datos al terminar.

Variables públicas: VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Configuradas en Vercel y en `.env.local`. Nunca poner una clave service_role en variables VITE.

### Habilitar correo de recuperación

La función `nexo-recovery` usa `RESEND_API_KEY` con permiso de envío y `NEXO_MAIL_FROM` con un remitente del dominio verificado en Resend. Guarda ambas variables en los secretos de Edge Functions del proyecto Nexo. La clave es solo del servidor. Al configurarlas, comprueba con un buzón propio la recepción de la confirmación y del enlace de restablecimiento. Las cuentas deben verificar su buzón antes de poder recuperar la contraseña. Los enlaces de restablecimiento usan Supabase Auth y el estado del buzón se guarda mediante `database/password_recovery.sql`.

## Equipos, usuarios y permisos

Proyecto independiente szrbdmqrrkzqrqpnnyuq de Nexo Gestión. La pantalla Equipos permite crear, renombrar, describir y eliminar equipos vacíos. Renombrar conserva las asignaciones y registros asociados. Usuarios permite crear cuentas, cambiar nombre, rol, equipos y desactivar acceso. Las contraseñas iniciales se muestran una sola vez al administrador; no se envían invitaciones ni mensajes automáticamente. Son cuentas aprovisionadas por el administrador, no una verificación de titularidad del correo. El titular puede cambiar contraseña/correo en Configuración.

Roles aplicados en servidor:
- Administrador: toda la organización, equipos, usuarios, zonas, copias y canales.
- Coordinador: consultar, registrar, editar y eliminar personas/actividades de sus equipos; consultar el historial de esos registros.
- Operador: consultar, registrar y editar en sus equipos, sin eliminar ni cambiar permisos.
- Lector: consultar solo sus equipos.

Sin equipos asignados, un miembro no ve personas ni actividades. Desactivar cuenta retira acceso a los datos incluso con un token aún vigente. El directorio de responsables solo expone compañeros accesibles; sus correos solo son visibles para administradores. Las cuentas inactivas no pueden recibir tareas. La aplicación usa updated_at para rechazar ediciones sobre una versión que ya cambió; recargar antes de reintentar.

## Operación

Actividades incluye responsable perteneciente al equipo, prioridad y estado. La fecha/finalidad del consentimiento se registra junto con el contacto, con un registro de consentimiento asociado; el operador debe conservar el soporte de autorización. No se adjuntan documentos de consentimiento en esta versión.

Historial conserva autor, fecha, entidad, ID y nombres de los campos cambiados. No almacena snapshots de teléfonos/correos/contraseñas. Es inmutable para usuarios de la aplicación. Los movimientos entre equipos se reservan al historial administrativo para no revelar el destino a un equipo anterior.

Importación: plantilla CSV o primera hoja .xlsx, máximo 500 filas y 1 MB. Vista previa obligatoria, validación de formato/equipo/fecha/finalidad/consentimiento y duplicados por correo dentro del equipo. El lote se inserta en una transacción; un fallo cancela todo el lote. El historial registra cada alta. No se importan cuentas ni accesos.

Territorio usa Leaflet/OpenStreetMap, sin geolocalizar personas. Abre en Colombia y muestra áreas aproximadas configurables (municipio, centro y radio); no son polígonos oficiales. Las zonas reales se entregan sin coordenadas porque el propietario indicó Colombia sin municipios concretos. Administrador: crear/ubicar zonas desde Territorio. Los conteos se calculan únicamente con registros accesibles. En simulación las áreas de Bogotá son ficticias y se identifican como tales.

## Copias

Cron nexo-daily-backup: 07:00 UTC / 02:00 Colombia, retención de 30 días. Copias JSON internas en nexo_private.backups de personas y actividades, con referencia de equipos y zonas. Restaurar recrea referencias ausentes sin reemplazar equipos/zonas existentes ni modificar permisos. Configuración permite crear, descargar y restaurar; cada restauración crea antes una copia del estado actual. Solo administradores pueden ejecutar estas funciones.

Descargar periódicamente y guardar fuera de Supabase. Las copias internas no son un respaldo ante pérdida completa del proyecto; tampoco incluyen cuentas, permisos, historial ni archivos. El plan gratuito puede pausar proyectos inactivos; el cron requiere que la base esté activa. No se contrató ningún plan de pago.

## Publicación

Despliegue manual de archivos revisados en Vercel. No hay publicación automática desde GitHub configurada. Las credenciales iniciales y los archivos .env no se incluyeron en el despliegue.

## Simulación y reportes

En el acceso inicial, pulsar «Ver simulación con datos ficticios». Con sesión, usar «Ver simulación» en la barra superior. Hay 36 contactos y 12 actividades ficticias, editables solo en memoria. Salir o recargar descarta los cambios. La simulación no escribe en Supabase ni usa envíos programados. Los resúmenes compartidos se marcan SIMULACIÓN.

Reportes incluye distribución por equipo, avance de actividades, zonas y estados. WhatsApp y Telegram abren el selector de destinatario para confirmar manualmente el envío; se comparte un resumen de cantidades, sin nombres ni contactos. También se puede copiar o imprimir a PDF.

Los filtros por equipo y fechas se aplican al resumen, las gráficas y las descargas CSV. Para personas se usa la fecha de registro y para actividades la fecha prevista. Los CSV se pueden abrir en Excel.

## Envío diario programado

Configuración → Conectar Telegram, solo para administradores, también accesible en /#telegram. Abrir BotFather, crear un bot con /newbot y pegar el token en el campo protegido. Comprobar bot, abrirlo y pulsar Iniciar, buscar chats recientes o indicar el Chat ID, confirmar permiso y guardar en pausa. En grupos hay que añadir el bot; en canales debe poder publicar. La búsqueda muestra solo nombres e identificadores; no cambia webhooks existentes ni confirma actualizaciones. Si el bot ya tiene webhook, usar Chat ID manual o un bot dedicado.

Enviar la prueba requiere autorización explícita. El servidor calcula el resumen de toda la organización, sin nombres ni contactos. Solo después de una prueba aceptada se puede autorizar y activar el reporte diario a la hora de Colombia elegida. Las pruebas tienen una espera de 30 segundos y no alteran la programación. Se puede pausar el horario sin perder el bot. El token se guarda cifrado en Vault y no vuelve al cliente. La función nexo-telegram verifica la sesión y el rol administrador; su autenticación está implementada dentro de la función.

WhatsApp se configura en Envíos programados: requiere Cloud API, token, ID de número, destinatario con consentimiento y plantilla aprobada con un único parámetro de cuerpo para el resumen. El proveedor puede facturar mensajes; no se contrató ni activó ningún servicio de pago.

Tokens cifrados en Supabase Vault, sin lectura desde el cliente. Cron cada minuto llama a nexo-dispatch con secreto en Vault. El servicio reclama cada canal una sola vez al día y registra aceptación/rechazo/resultado incierto; no reintenta automáticamente los fallos para evitar duplicados. No es una garantía de entrega o lectura. Las cuentas del proveedor siguen pendientes de conectar y el envío real no se ha probado con ellas. La base debe estar activa.

Pruebas: `npm test`, `npm run test:ui`, `npm run build`. Las pruebas de navegador usan Chromium de Playwright (`npx playwright install chromium`). La prueba del espacio personal comprueba la conservación de actividades tras recargar, el contenido del CSV filtrado y la separación con la simulación. Para verificar la publicación, especificar `TEST_BASE_URL` y habilitar `TEST_REAL_ADMIN=1` si se dispone de las credenciales locales.

Las seis funciones operativas solicitadas están implementadas. Quedan tareas de puesta en marcha: correo real de recuperación, posicionar zonas reales, asignar usuarios/equipos, conectar mensajería y conservar copias externas. No se afirma cumplimiento legal automático ni auditoría de penetración.

## Validación y cambios de esquema

Migraciones remotas aplicadas solo al proyecto Nexo. Fuentes: database/operations.sql (estructura y RLS), database/server_validation.sql, database/private_management.sql, database/backup_operations.sql y database/telegram_setup.sql. Las migraciones base anteriores están en database/schema.sql, backups.sql y messaging.sql. No volver a ejecutar archivos de creación sobre una base ya migrada. Las versiones aplicadas se conservan en el historial de migraciones de Supabase.

Pruebas de permisos e integridad en tests/permissions.sql y tests/operations.sql: transacciones con rollback. tests/integration-users.mjs es una comprobación explícita de aprovisionamiento real, no forma parte de npm test; crea una cuenta de prueba que debe limpiarse después. tests/ui verifica simulación, importación CSV/XLSX y mapa en escritorio/móvil. La prueba de administrador publicada es de solo lectura y requiere TEST_REAL_ADMIN=1.

Dependencias añadidas: Leaflet para mapa, PapaParse para CSV y read-excel-file para XLSX, con versiones exactas y lockfile. Mapa e importador cargan bajo demanda.
