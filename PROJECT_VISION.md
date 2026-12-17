# Propósito y visión de Nexo Gestión

## Origen del proyecto
El propietario solicitó construir una aplicación **web responsive**, inspirada en un video publicitario de un sistema de gestión de campañas. La referencia muestra la necesidad de dejar atrás planillas dispersas, llamadas y coordinación fragmentada por mensajería. La solución debe centralizar registros, equipos, tareas y seguimiento operativo. Se toma la **idea funcional**, no se pretende copiar código, identidad visual ni recursos propietarios del producto del video.

Referencia del usuario: https://www.facebook.com/share/v/1FeLcyeZYX/

## Objetivo general
Diseñar, desarrollar y desplegar una plataforma web responsive, segura y escalable para administrar **operaciones de campañas y equipos de trabajo**, mediante registros consentidos de contactos, gestión de equipos, planificación de actividades, visualización territorial agregada y reportes descriptivos, facilitando la coordinación y la trazabilidad de las operaciones desde computador o celular.

## Problemas que buscamos resolver
- Información dispersa y duplicada entre hojas de cálculo y herramientas de mensajería.
- Poca visibilidad de las tareas, sus responsables, fechas y estados.
- Dificultad para consolidar estadísticas operativas y exportar información.
- Falta de permisos diferenciados, historial de cambios y una fuente compartida de datos.
- Necesidad de consultar zonas de operación sin mostrar ubicaciones privadas de individuos.

## Alcance funcional deseado
1. **Dashboard:** KPIs reales de registros, equipos y actividades; tendencias basadas en eventos almacenados (no gráficas ficticias en producción).
2. **Contactos/personas:** alta, edición, búsqueda, filtros, baja y exportación; consentimiento verificable, finalidad y fecha de registro.
3. **Equipos y usuarios:** grupos, responsables, pertenencia y roles (administrador, coordinador, operador y lector).
4. **Actividades:** planificación, asignación, fecha, prioridad, estado y seguimiento.
5. **Territorio:** mapa por zonas operativas y estadísticas geográficas agregadas; no mapas con domicilios individuales.
6. **Reportes:** indicadores descriptivos, filtros y exportaciones CSV/Excel con permisos.
7. **Configuración y auditoría:** preferencias generales, acceso, historial de cambios y control de datos.

## Requisitos no funcionales
- Interfaz en español, usable, accesible y mobile-first/responsive.
- Estados de carga, errores, formularios validados y confirmación de acciones destructivas.
- Seguridad por defecto y principio de mínimo privilegio.
- Protección de datos personales de acuerdo con legislación aplicable (evaluar requisitos colombianos, incluida Ley 1581 de 2012, con asesoría competente).
- Registro del consentimiento, gestión de eliminación/rectificación y políticas de conservación.
- Escalabilidad, componentes reutilizables, pruebas y documentación actualizada.

## Stack y evolución
El MVP 0.1 usaba React, Vite, Tailwind, Recharts y persistencia en el navegador. La versión de trabajo usa Supabase PostgreSQL, Auth y RLS, con Leaflet/OpenStreetMap y publicación en Vercel.

## Fases sugeridas
- **Fase 0 — prototipo actual:** interfaz responsive y CRUD local de contactos y actividades, vista de equipos, métricas de demostración y exportación CSV.
- **Fase 1 — base técnica:** separar componentes, rutas, servicios, modelos y pruebas; eliminar supuestos de demostración.
- **Fase 2 — backend seguro:** tablas y migraciones de Supabase, autenticación, roles, políticas RLS, consentimiento y auditoría. Nunca introducir datos reales antes de probar estos controles.
- **Fase 3 — operación:** equipos editables, asignaciones, filtros avanzados, reportes reales y mapas agregados por zonas.
- **Fase 4 — publicación:** despliegue en Vercel, accesibilidad, monitoreo, copias de seguridad y pruebas de seguridad.

## Criterios de éxito
- Un usuario autorizado puede administrar registros y actividades desde móvil y escritorio.
- Los indicadores reflejan datos persistidos, no cifras ficticias.
- Los permisos impiden acceso cruzado indebido a registros.
- Las operaciones importantes tienen trazabilidad.
- Es posible consultar y exportar datos operativos respetando el consentimiento y el acceso autorizado.

## Límites de uso
Esta es una herramienta de **gestión operativa**. No implementar perfiles de afinidad política, inferencias de intención de voto, segmentación para persuasión política individual, vigilancia de personas o mapas de domicilios. No almacenar categorías sensibles sin una evaluación jurídica, necesidad legítima y controles adecuados.

## Estado actualizado — 15 de noviembre de 2026

La publicación actual incorpora Supabase Auth, base compartida con permisos por equipo y roles, equipos y usuarios editables, tareas con responsables y prioridades, historial inmutable de cambios, finalidad/fecha de consentimiento, importación CSV/XLSX validada y atómica, mapas agregados configurables en Colombia, copias internas y simulación aislada.

La portada permite crear una cuenta con nombre de usuario, abrir un espacio propio en la nube e invitar colaboradores a un equipo. El modo personal sin cuenta sigue guardando sus datos en el navegador. Los reportes admiten filtros por equipo y fechas y exportación CSV de personas o actividades.

Los mapas muestran centros/radios operativos aproximados, no domicilios ni límites oficiales. Las zonas reales siguen sin ubicar hasta que el administrador indique municipio y coordenadas. La programación Telegram/WhatsApp está desplegada; conectar los proveedores y verificar entrega real es una tarea de puesta en marcha. Las copias no incluyen identidades Auth ni sustituyen una copia externa completa. Ver README.md y REVISION.md para las pruebas y límites.
