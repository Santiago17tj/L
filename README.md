# Nexo Gestión — MVP web responsive

> **Visión del proyecto:** plataforma web responsive de gestión operativa de campañas y equipos: personas registradas con consentimiento, coordinación de actividades, equipos, reportes y visualización de zonas agregadas. El objetivo es evolucionar del MVP local a una solución segura y multiusuario.  
> **Para Codex y otros agentes:** leer [AGENTS.md](./AGENTS.md) y [PROJECT_VISION.md](./PROJECT_VISION.md) antes de modificar código.

Primera versión funcional de un sistema de gestión administrativa inspirado en las interfaces que aparecen en un video de referencia. No es una copia del software propietario mostrado en el anuncio.

## Requisitos
- Node.js 20.19+ o 22.12+
- npm

## Ejecutar
```bash
npm install
npm run dev
```
Abre la dirección que muestre Vite (normalmente http://localhost:5173).

### Probar desde el celular
El servidor se inicia en toda la red local (`--host 0.0.0.0`). Con el celular conectado a la misma red Wi-Fi, abre la dirección **Network** que muestra la terminal (por ejemplo `http://192.168.1.11:5173`). No requiere configuración adicional.

## Compilar para publicar
```bash
npm run build
npm run preview
```
La carpeta `dist/` es el resultado listo para desplegar en Vercel como proyecto Vite.

## Funcionalidades de esta versión
- Dashboard con métricas, gráfico ilustrativo y distribución por zona.
- Registro, edición, borrado, búsqueda y filtro de personas.
- Validación del consentimiento antes de crear o editar un registro.
- Vista de equipos con sus integrantes.
- Creación, edición, borrado y estados de actividades.
- Reportes y exportación a CSV compatible con Excel.
- Diseño responsive y menú móvil.
- Restauración o borrado de los datos de demostración.
- Persistencia en `localStorage` del navegador.

## Importante: limitaciones y privacidad
Este es un **prototipo local**, con datos ficticios. No tiene backend, inicio de sesión real, sincronización, copias de seguridad, geolocalización ni seguridad apropiada para datos personales reales. No lo utilices en producción sin implementar autenticación, control de roles, seguridad de transporte, políticas de retención, mecanismos de derechos del titular y permisos por fila en la base de datos. Evita registrar preferencias políticas o perfiles sensibles.

## Arquitectura de siguiente fase
- `frontend`: React + Vite + Tailwind.
- `backend`: Supabase (PostgreSQL, Auth, RLS) o una API propia.
- Tablas sugeridas: `profiles`, `teams`, `contacts`, `activities`, `audit_events`, `consent_records`.
- `profiles`: usuario autenticado, rol y equipo.
- `contacts`: nombre, contacto, zona, equipo, consentimiento, estado.
- `activities`: título, fecha, equipo responsable, estado.
- `audit_events`: registro de quién creó, modificó o eliminó registros.
- Roles: administrador, coordinador, operador, lector.
- Mapas opcionales para áreas geográficas agregadas, sin ubicación precisa de personas.

## Datos de prueba
Los contactos y correos `@ejemplo.com` son ficticios. El gráfico de evolución muestra datos ilustrativos; no debe interpretarse como analítica histórica real.
