# Manual de uso — Nexo Gestión

> **Versión interactiva recomendada (con botones sobre capturas reales y simulador de roles):**  
> https://nexo-gestion-topaz.vercel.app/manual.html

**Nexo Gestión** centraliza contactos autorizados, equipos, actividades con responsables, zonas operativas aproximadas y reportes desde **computador o celular**, sin instalar nada.

---

## 1. Tres formas de entrar

![Portada y modos de acceso](public/manual/01-portada.png)

1. **Entrar / Crear una cuenta (modo nube):** datos compartidos en el servidor con permisos por equipo.
2. **Ver simulación con datos ficticios:** modo práctica aislado — todo se borra al salir y **nunca toca datos reales**.
3. **Abrir espacio personal:** sin cuenta, guardado solo en ese navegador.

---

## 2. Resumen y tablero en vivo

![Resumen en vivo con indicadores y distribución por zona](public/manual/02-resumen.png)

Muestra conteos reales de personas, registros activos, equipos, actividades pendientes/vencidas, tendencia por fecha y distribución por zona.

---

## 3. Roles y permisos

| Rol | Qué puede hacer |
| --- | --- |
| **Administrador** | Control total: todos los equipos, mapa, usuarios, invitaciones, copias y Telegram/WhatsApp. |
| **Coordinador** | Registra, edita, elimina y revisa historial **en sus equipos asignados**. |
| **Operador** | Registra y edita personas/actividades **en sus equipos asignados** (no elimina). |
| **Lector** | Solo consulta información, mapa y reportes **de sus equipos asignados**. |

---

## 4. Orden rápido de uso (con capturas reales)

### Paso 1 — Equipos (`Equipos`)
Crea los frentes de trabajo (*Logística*, *Norte*, etc.). Si renombras un equipo, sus contactos y actividades se actualizan solos.

### Paso 2 — Territorio (`Territorio`)
![Mapa operativo agregado de Colombia](public/manual/04-territorio.png)

El administrador ubica zonas haciendo clic en el mapa, eligiendo una ciudad o definiendo coordenadas y radio aproximado. **Nunca** se muestran domicilios individuales.

### Paso 3 — Usuarios (`Usuarios`)
Crea cuentas con contraseña temporal (organización principal) o genera enlaces privados de invitación de un solo uso válidos por 7 días (espacios en la nube).

### Paso 4 — Personas e importación CSV / Excel (`Personas`)
![Personas con vista previa de importación CSV/Excel](public/manual/06-personas.png)

- **Individual:** teléfono obligatorio (7–15 dígitos), correo **opcional** y confirmación de consentimiento.
- **Masiva:** hasta **500 filas / 1 MB** en `.csv` o `.xlsx`. Si una fila tiene error, el lote completo se cancela antes de guardar.
- **Revocación:** al editar un contacto puedes pulsar **Revocar consentimiento** (pasa a *Inactivo / Revocado* y queda constancia).

### Paso 5 — Actividades (`Actividades`)
![Actividades con prioridad, zona, notas y avance rápido](public/manual/07-actividades.png)

Asigna equipo, responsable activo, prioridad (*Baja, Media, Alta, Urgente*), zona opcional, fecha y notas. Avanza estados en un clic (`Pendiente → En progreso → Completada`) y exporta CSV filtrado.

### Paso 6 — Reportes (`Reportes`)
![Reportes y botones de compartir por WhatsApp y Telegram](public/manual/08-reportes.png)

Filtra por equipo y rango de fechas, descarga CSV para Excel, imprime a PDF o comparte el resumen numérico (**sin nombres ni teléfonos**) por WhatsApp o Telegram.

### Paso 7 — Historial y Copias de seguridad
- **Historial:** trazabilidad de creaciones, ediciones y eliminaciones en español.
- **Configuración → Copias de datos:** descarga respaldos externos `.json` y restaura copias internas de los últimos 30 días.

---

## 5. Uso en celular

![Vista móvil con tarjetas apiladas sin desplazamiento horizontal](public/manual/10-movil-tarjetas.png)

Menú desplegable (`☰`) arriba a la izquierda y tablas convertidas automáticamente en tarjetas verticales sin desplazamiento lateral.
