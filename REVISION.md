# Verificación del 15 de noviembre de 2026

- Publicado en https://nexo-gestion-topaz.vercel.app. Despliegue dpl_6MbSbFmmP4joGiLMYzU11Tdb9uXk, READY.
- Login y cierre de sesión comprobados en la web publicada. Panel sin datos de demostración. Configuración muestra cambios de acceso y copias.
- Registro y edición de persona, registro de actividad y restricción de consentimiento comprobados por API real.
- Copia, descarga, borrado y restauración comprobados mediante API. El registro recuperó exactamente el estado editado. Datos de prueba retirados de las tablas actuales.
- Lectura anónima no devuelve registros; llamadas de copias sin sesión rechazadas. Roles y membresía aplicados mediante RLS en servidor.
- Copia diaria programada y activa, retención de 30 días. Primera copia creada. No se ha observado todavía una ejecución en el horario diario; la función se ejecutó y verificó manualmente.
- Compilación de producción correcta. npm audit: cero vulnerabilidades conocidas.
- Función temporal de creación de administrador cerrada y reemplazada por respuesta 410 con JWT obligatorio después de crear la cuenta.
- Asesor de seguridad revisado: función predeterminada rls_auto_enable endurecida revocando acceso público. Funciones de copias elevan privilegios deliberadamente y validan membresía admin en cada llamada; tabla privada sin políticas de usuario deliberadamente inaccesible. Protección contra contraseñas filtradas no está activada. No es una auditoría de penetración completa.
- Las versiones de datos están dentro de la misma base y no cubren pérdida del proyecto ni de cuentas. Exportar y conservar fuera. Esta limitación fue aceptada por el propietario.
- Credenciales provisionales en archivo local .nexo-access.txt, excluido de Git y de Vercel. El correo ficticio no permite recuperación por email.
- JP Racing Base y BarrioYa de Vercel no se modificaron durante esta integración.

## Menú, simulación y mensajería — 15 de noviembre

- Menú móvil con desplazamiento propio, bloqueo del fondo, Escape, foco contenido y restauración de posición al cerrar. Cabecera móvil fija durante desplazamiento.
- Simulación accesible sin cuenta y desde la barra superior. CRUD ficticio en memoria; no se migran datos a producción.
- Reportes por equipos y avance, enlaces de compartir manualmente y PDF mediante impresión del navegador.
- Programación diaria de resumen Telegram/WhatsApp desplegada en Supabase. Ningún canal activado, ningún mensaje enviado a terceros. Faltan credenciales de los proveedores y validación de entrega real.
- Cuatro pruebas de formato/proveedores con respuestas simuladas. Dos pruebas de navegador: scroll móvil/foco y CRUD simulado sin peticiones de escritura a Supabase. SQL transaccional comprobó controles de administrador, guardado pausado, reclamo único y exclusión de duplicados. Los datos de prueba de canales se revirtieron.
- Cron invoca el servicio y devuelve HTTP 200 sin trabajos. La primera invocación previa a la publicación de la función devolvió 404; las siguientes completaron correctamente.
- La guía y visión nuevas del remoto se leyeron y se conservaron localmente. No se realizó push ni sustitución del código remoto.

Publicación de menú, simulación y mensajería: dpl_r1J3g4wrk1CPzpVSWb4x4GYnU9CA (READY). El programador rechaza solicitudes sin secreto con HTTP 403; sus dos últimas invocaciones cron respondieron 200. No hay canales externos configurados.

## Operación completa — 15 de noviembre de 2026

Implementado: equipos editables con renombrado en cascada, usuarios con alta administrativa/contraseña temporal, nombre/rol/equipos/estado editables, permisos por equipo en RLS, responsables activos del equipo, prioridades, historial inmutable y sin snapshots de datos de contacto, consentimiento con fecha/finalidad, importación CSV/XLSX atómica y mapa de áreas agregadas en Colombia.

Pruebas:
- 8 pruebas Node de validación y formato.
- 4 flujos de navegador: menú móvil; CRUD/reportes simulados; equipos/usuarios/asignaciones/importación CSV/historial/mapa en escritorio; importación XLSX y creación de área en móvil. Ninguna escritura en Supabase desde simulación.
- tests/permissions.sql ejecutado con rollback: aislamiento entre equipos, directorio restringido, operador sin eliminación, lector sin escritura, desactivación inmediata, bloqueo de escalada y respaldo administrativo, responsable incompatible rechazado, coordinador con historial de su equipo.
- tests/operations.sql ejecutado con rollback: importación completa o ninguna fila, duplicados, consentimiento, renombrado, responsables/prioridades, restauración e historial no modificable.
- Prueba de aprovisionamiento real por función: creación/login de una cuenta operadora temporal, aislamiento, rechazo de escalada, edición optimista y desactivación. Se retiraron el contacto y la cuenta de prueba al terminar. Su rastro administrativo permanece en el historial.
- Compilación correcta sin advertencia de archivos grandes. Mapa e importador cargan bajo demanda. npm audit no encontró vulnerabilidades conocidas.

Seguridad revisada: implementaciones nuevas de gestión elevadas a esquema privado y envolturas públicas sin privilegios elevados. Asesor mantiene avisos de funciones administrativas anteriores con control admin explícito, tablas privadas sin políticas deliberadamente inaccesibles y pg_net no reubicable. La protección de contraseñas filtradas sigue desactivada; ver https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection. No es una auditoría de penetración completa.

Límites: las áreas son centros/radios aproximados configurables, no polígonos oficiales. Las zonas reales no se ubicaron por suposición. No se envían invitaciones automáticas: el administrador entrega la contraseña temporal de la nueva cuenta por un canal privado. El correo provisional inicial y la mensajería externa siguen requiriendo configuración del propietario. Las copias recuperan personas/actividades y referencias faltantes, no identidades/permisos/historial. No se tocaron JP Racing Base ni BarrioYa.

Despliegue operativo final: dpl_CFkRLrBRm1EWAgTECqMcfdpa8XJW (READY). Cinco pruebas Playwright aprobadas contra https://nexo-gestion-topaz.vercel.app, incluida navegación administrativa real de solo lectura; ocho pruebas Node aprobadas y dos baterías SQL con rollback.

## Telegram: preparación de conexión (15 noviembre 2026)
- Asistente en Configuración → Conectar Telegram, acceso directo /#telegram. BotFather, comprobación de identidad, búsqueda de chats sin alterar webhooks, destino validado y guardado inicialmente en pausa.
- Token cifrado en Vault; función nexo-telegram autenticada en servidor, acceso exclusivo de administrador. Prueba con confirmación, espera de 30 segundos y resultado independiente del horario. Activación diaria tras prueba aceptada.
- Fuentes: src/TelegramSetup.jsx, src/Messaging.jsx, src/main.jsx, src/style.css, database/telegram_setup.sql, supabase/functions/nexo-telegram/ y README.md. Pruebas: tests/telegram.test.mjs, tests/telegram.sql, tests/ui/telegram.spec.js y ampliación de tests/ui/admin.spec.js.
- Verificación: 12 pruebas Node aprobadas, SQL transaccional con rollback aprobado, navegador con proveedor y escrituras simulados aprobado en escritorio/móvil. API publicada: sesión real válida, token inválido rechazado sin llamada al proveedor y acceso anónimo rechazado. Revisión de interfaz publicada con administrador aprobada; primer intento excedió la espera inicial de acceso y el siguiente pasó.
- Vercel producción dpl_4gihg1Bm9x6BZWpZgePPkKzPQZTo READY; función nexo-telegram ACTIVE; cron nexo-message-dispatch activo cada minuto. No hay canales configurados: falta el token y chat del propietario. No se enviaron mensajes reales.
- Sin cambios a JP Racing Base ni BarrioYa.
