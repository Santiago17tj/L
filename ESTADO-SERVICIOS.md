# Estado de servicios

Nexo Gestión: proyecto Supabase fonspjidarhxembwqprh / organización uwckuhdmausdwmqxnhpo (pendiente aplicar una vez database/barrancabermeja_upgrades.sql en SQL Editor para habilitar edad, barrio, confirmación Sí/Tal vez/No, categoría libre y Verificada en la base real). Vercel prj_kW6kYWrtPEozFltIbfLpSOM3Twkm (cuenta santiago17tj / team_vZMDpI9tIWCUImRUWZL5AlX6), URL https://nexo-gestion-topaz.vercel.app (guía interactiva en https://nexo-gestion-topaz.vercel.app/manual.html), despliegue activo dpl_2snrs19cGSDzw7wBTQ2BJBqUD3nt (READY) con VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY actualizadas y Vercel Schedule `supabase-keepalive` (`0 10 */2 * *`, `America/Bogota`, función privada `api/keepalive.js`) + GitHub Actions `Supabase Keepalive` (`30 14 */3 * *` UTC, escalonado) usando `public.nexo_keepalive_ping()` (con respaldo a lectura de `public.nexo_keepalive`) para evitar pausas por inactividad con doble redundancia.

Operación implementada: equipos, usuarios, acceso por equipo, responsabilidades/prioridades, auditoría, importación y mapa agregado. Fuentes y pruebas en README.md y REVISION.md.

JP Racing Base y BarrioYa: fuera de todo cambio. Liedtext: conservar. Código respaldado en GitHub (origin/main, https://github.com/Santiago17tj/L.git); despliegue productivo en Vercel gestionado manualmente sin publicación automática.
