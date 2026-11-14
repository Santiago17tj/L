# AGENTS.md — Guía para Codex y asistentes de programación

## Misión
Desarrollar **Nexo Gestión**, una aplicación web responsive para la organización administrativa y seguimiento operativo de campañas y equipos. Leer [PROJECT_VISION.md](./PROJECT_VISION.md) y [README.md](./README.md) antes de hacer cambios. Priorizar funcionalidad real, seguridad, claridad, diseño moderno y continuidad del código existente.

## Fuente de verdad y estado actual
- **Implementado:** React 19 + Vite 6 + Tailwind CSS 4, lucide-react y Recharts.
- **Código actual:** `src/main.jsx` (aplicación y lógica), `src/style.css` (estilos), `index.html` y `vite.config.js`.
- **Datos:** ficticios con persistencia `localStorage` en el navegador; no hay sincronización.
- **Pantallas del MVP:** dashboard, contactos/personas, equipos, actividades, reportes y configuración.
- **No implementado:** autenticación real, Supabase, políticas RLS, API, auditoría de servidor, mapa real, despliegue productivo.

No declarar como funcional lo que solo está propuesto. Antes de cambiar arquitectura, inspeccionar el código y comprobar scripts reales de `package.json`.

## Producto esperado
- Dashboard con indicadores reales, estados y tendencias.
- CRUD de contactos consentidos, búsqueda, filtros, importación/exportación con validación.
- Gestión de equipos, usuarios y permisos.
- CRUD de actividades, responsables, fechas y seguimiento.
- Reportes descriptivos y mapas por zonas agregadas.
- UI responsive, en español, con navegación móvil y escritorio.
- Base de datos compartida segura para producción.

## Plan técnico preferido
1. Conservar React/Vite/Tailwind, evitando reescrituras innecesarias.
2. Refactorizar gradualmente `src/main.jsx` a componentes, páginas, hooks y servicios pequeños.
3. Añadir Supabase PostgreSQL + Auth con migraciones versionadas; diseñar tablas `profiles`, `teams`, `contacts`, `activities`, `consent_records`, `audit_events`.
4. Implementar RLS y permisos por equipo/rol **antes** de habilitar datos reales o publicar formularios.
5. Integrar Leaflet/OpenStreetMap únicamente para representación territorial agregada.
6. Preparar despliegue Vercel, configuración por variables de entorno y pruebas automáticas.

Las dependencias que no existen todavía son propuestas y deben añadirse solo cuando corresponda.

## Reglas de trabajo para agentes
- Responder y escribir la interfaz y documentación de producto preferentemente en español.
- Hacer cambios pequeños, comprobables y consistentes con el diseño actual.
- No borrar módulos ni funcionalidades preexistentes sin motivo técnico documentado.
- No inventar cifras, datos históricos, usuarios ni integraciones.
- Validar entradas; mostrar estados vacíos, errores y confirmaciones para borrados.
- No almacenar secretos en el código ni subir `.env`; usar `.env.example` sin claves reales.
- Nunca confiar en ocultar botones como control de autorización: imponer permisos en backend/RLS.
- Reducir datos personales, registrar consentimiento y permitir rectificación/borrado.
- No crear perfiles políticos individuales, clasificación de intención de voto o campañas de persuasión segmentada.
- Documentar migraciones, decisiones de arquitectura y nuevas dependencias.
- Al finalizar una tarea, informar archivos tocados, pruebas ejecutadas y tareas pendientes.

## Flujo de comprobación
```bash
npm install
npm run dev
npm run build
```
Usar `npm run build` como comprobación de compilación; si falla, reportar el error real. Añadir pruebas al incorporar módulos críticos. No afirmar que algo fue probado sin ejecutarlo.

## Definición de terminado
Una tarea está terminada cuando funciona tanto en escritorio como en móvil, contempla errores y datos vacíos, no rompe funciones existentes, cumple validaciones/seguridad pertinentes, y la documentación coincide con el estado del código.

## Primera prioridad sugerida
Auditar el MVP actual y crear estructura modular manteniendo el comportamiento. Después planificar el esquema de Supabase y sus políticas de seguridad, antes de migrar datos.
