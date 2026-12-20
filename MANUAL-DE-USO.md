# Manual de uso — Nexo Gestión

**Enlace de ingreso:** https://nexo-gestion-topaz.vercel.app

**Nexo Gestión** es una aplicación web para centralizar contactos autorizados, equipos de trabajo, actividades con responsables, zonas operativas aproximadas y reportes — reemplazando hojas de cálculo sueltas y coordinación fragmentada por chat. Funciona desde **computador y celular** sin instalar nada.

---

## 1. Las 3 formas de entrar (¿cuál elegir?)

En la pantalla inicial verás tres opciones:

1. **Entrar a tu espacio / Crear una cuenta (modo nube compartido):**
   - Úsalo para trabajar en equipo con datos guardados en el servidor en tiempo real.
   - Cada persona entra con su usuario/correo y contraseña y solo ve los equipos que tiene asignados.
   - Si te invitaron mediante un enlace (`#invitar=...`), ábrelo, inicia sesión o crea tu cuenta y acepta la invitación.
   - Con **Mis espacios** puedes alternar entre tu propio espacio y los equipos donde te hayan invitado.
2. **Ver simulación con datos ficticios (modo práctica):**
   - Es un entorno completamente aislado con ejemplos falsos.
   - **Todo lo que crees, edites o borres aquí se descarta al salir** y nunca toca los datos reales.
   - Ideal para aprender a usar el sistema o mostrárselo a alguien sin riesgo.
3. **Abrir espacio personal (sin cuenta):**
   - Guarda los datos **únicamente dentro de ese navegador** (no se sincroniza entre dispositivos ni con otros usuarios).
   - Si lo usas, exporta tus archivos CSV antes de cambiar de equipo o borrar los datos del navegador.

---

## 2. Roles y permisos

Los permisos se validan directamente en el servidor:

| Rol | Qué puede hacer |
| --- | --- |
| **Administrador** | Ve toda la organización. Crea y edita equipos, ubica zonas en el mapa, gestiona usuarios e invitaciones, consulta todo el historial, descarga/restaura copias de datos y configura Telegram/WhatsApp. |
| **Coordinador** | Registra, edita y elimina personas y actividades **de sus equipos asignados**, exporta reportes y revisa el historial de sus equipos. |
| **Operador** | Registra y edita personas y actividades **de sus equipos asignados**. No puede eliminar registros ni cambiar permisos. |
| **Lector** | Solo consulta información, mapas y reportes **de sus equipos asignados**. |

---

## 3. Cómo usar el aplicativo paso a paso

Este es el orden recomendado para empezar desde cero:

### Paso 1 — Crear equipos (`Equipos`)
Crea los frentes o áreas de trabajo (por ejemplo: *Logística*, *Comunicaciones*, *Territorio Norte*). Cada equipo agrupa a sus contactos, actividades y colaboradores.

> Si más adelante renombras un equipo, sus personas y actividades se actualizan automáticamente. Solo se puede eliminar un equipo cuando no tiene registros asignados.

### Paso 2 — Configurar zonas en el mapa (`Territorio`)
Antes de registrar contactos, ubica tus zonas operativas (solo el administrador puede editarlas):
1. Elige una zona existente o selecciona **Crear zona**.
2. Puedes elegir una **Ciudad de referencia** de Colombia, escribir coordenadas manuales o **hacer clic directamente sobre el mapa**.
3. Define el **Radio aproximado (metros)** y pulsa **Guardar zona**.

> El mapa muestra áreas operativas aproximadas y totales agregados (personas visibles y actividades abiertas por zona). **Nunca** se muestran domicilios individuales ni se envían contactos al proveedor del mapa.

### Paso 3 — Agregar o invitar colaboradores (`Usuarios`)
Solo visible para el administrador:
- **En la organización principal:** completa nombre visible, correo, rol y equipos permitidos. El sistema genera una **contraseña temporal única** (solo se muestra al crearla): entrégasela por un canal privado para que la cambie en *Configuración → Cambiar acceso*.
- **En un espacio en la nube:** selecciona equipo y rol y pulsa **Generar enlace de invitación**. El enlace es de **un solo uso** y vence en **7 días**. Desde allí mismo también puedes editar rol/equipos, revocar enlaces pendientes o retirar acceso.

### Paso 4 — Registrar personas y consentimiento (`Personas`)
Puedes cargar contactos de dos maneras:

- **Registro individual (`Nueva persona`):**
  - El **teléfono** es obligatorio (7 a 15 dígitos). El **correo electrónico es opcional** si la persona no tiene.
  - Selecciona **Zona**, **Equipo**, **Estado** (*Activo, Pendiente, Inactivo*), **Fecha de autorización** y **Finalidad autorizada**.
  - Marca la casilla de confirmación de consentimiento (sin soporte de autorización no permite guardar).
- **Carga masiva (`Importar CSV / Excel`):**
  - Pulsa **Descargar plantilla CSV** para ver las columnas exactas (`Nombre;Teléfono;Correo;Zona;Equipo;Estado;Consentimiento;Fecha consentimiento;Finalidad`).
  - Sube un archivo `.csv` o `.xlsx` (máximo **500 filas / 1 MB**, fecha `YYYY-MM-DD`, consentimiento `Sí`).
  - La app revisa todas las filas y te muestra una vista previa: **no guarda nada hasta que confirmes**, y si una fila tiene error (por ejemplo, duplicado, fecha inválida o equipo inexistente), se cancela todo el lote para no dejar datos a medias.

**Búsqueda, filtros y revocación de consentimiento:**
- Busca por nombre, teléfono, correo, zona, equipo o finalidad, y combina filtros de **equipo**, **zona** y **estado**.
- Al editar una persona verás su bloque **Constancia de consentimiento** con el historial de autorizaciones.
- Si una persona pide retirar su autorización, pulsa **Revocar consentimiento**: su estado cambia a **Inactivo**, aparece la etiqueta **Revocado** y queda constancia en el historial.

### Paso 5 — Planificar y seguir tareas (`Actividades`)
Pulsa **Nueva actividad** y define nombre, categoría, equipo, responsable (solo muestra miembros activos de ese equipo), prioridad (*Baja, Media, Alta, Urgente*), zona operativa opcional, fecha, estado y notas.

- Usa los botones rápidos de un clic en cada fila para avanzar estados: **Pendiente → En progreso → Completada**.
- Filtra por estado (incluyendo *Abiertas* y *Vencidas*), prioridad, equipo, zona o responsable (*Mis actividades*, *Sin asignar* o una persona puntual).
- Descarga en cualquier momento **Exportar CSV** con las columnas completas (incluyendo responsable, prioridad, zona y notas).

### Paso 6 — Consultar indicadores y compartir (`Resumen` y `Reportes`)
- **Resumen:** muestra los conteos reales en vivo (personas registradas, registros activos, equipos, actividades pendientes/vencidas), gráfica de registros por fecha, barras por zona, últimos registros y próximas actividades.
- **Reportes:**
  - Filtra por **Equipo** y rango de fechas (**Desde / Hasta**).
  - Descarga **Personas (CSV)** o **Actividades (CSV)** listos para abrir en Excel.
  - En **Compartir resumen**, puedes copiar el texto, abrir **WhatsApp** o **Telegram** (tú eliges el destinatario y confirmas manualmente el envío) o pulsar **Imprimir / PDF**.
  - El resumen para compartir contiene **solo cantidades agregadas**, nunca nombres, teléfonos ni correos.

### Paso 7 — Historial, cuenta y copias de seguridad (`Historial` y `Configuración`)
- **Historial:** muestra fecha, autor, tipo de acción (*Creación, Edición, Eliminación*), nombre del registro, equipo y campos modificados en español. Permite filtrar por búsqueda, acción, tipo de registro y equipo.
- **Configuración:**
  - **Cambiar acceso:** actualiza tu contraseña (mínimo 12 caracteres) y, si aplica, tu correo.
  - **Correo de recuperación:** vincula un correo real para usar *Olvidé mi contraseña* (requiere que el servicio de envío de correos esté habilitado en el servidor).
  - **Copias de datos (solo administrador):** descarga una copia `.json` para guardarla **fuera** de la nube, crea una copia manual o restaura una anterior (las copias internas se conservan 30 días y restauran personas, actividades y referencias faltantes de equipos/zonas sin alterar cuentas ni permisos).
  - **Conectar Telegram / Envíos programados (solo administrador de la organización principal):** opcional, para enviar un resumen numérico diario automático a la hora de Colombia elegida.

---

## 4. Uso desde el celular

- Toca el botón de menú (`☰`) arriba a la izquierda para abrir o cerrar la navegación.
- Las tablas de **Personas**, **Actividades**, **Usuarios**, **Territorio** e **Historial** se acomodan automáticamente en tarjetas verticales para leer sin desplazarse hacia los lados.
- Usa el botón de recarga (`↻`) arriba a la derecha para traer los últimos cambios del servidor en cualquier momento.

---

## 5. Preguntas frecuentes

**¿Puedo probar todo sin miedo a dañar los datos reales?**
Sí. En la portada (o desde el botón superior **Ver simulación**) entras a un modo con datos ficticios que nunca guarda cambios en el servidor.

**¿Puedo registrar a un contacto que no tiene correo electrónico?**
Sí. El teléfono es obligatorio y el correo es opcional. Si no tiene correo, el sistema evita duplicados comparando el teléfono dentro del mismo equipo.

**¿Por qué un compañero no ve todas las personas o actividades?**
Porque el acceso se filtra por equipo asignado. El administrador es el único que ve toda la organización; coordinadores, operadores y lectores solo ven sus equipos permitidos.

**¿Se envían datos personales cuando comparto un reporte por WhatsApp o Telegram?**
No. Tanto el botón manual de *Reportes* como el resumen diario automático envían únicamente totales y cantidades agregadas, nunca nombres, teléfonos ni correos.

**¿Qué pasa si la app pasa varios días sin abrirse?**
El sistema cuenta con una tarea automática programada cada 3 días que mantiene activa la base de datos para evitar pausas por inactividad en el plan gratuito.
