import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import {
  RefreshCw,
  LayoutDashboard,
  Users,
  UsersRound,
  CalendarDays,
  ChartNoAxesCombined,
  Settings,
  Menu,
  Search,
  Plus,
  Download,
  ArrowUpRight,
  ChevronDown,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Trash2,
  Pencil,
  X,
  ShieldCheck,
  ChevronRight,
  Activity,
} from 'lucide-react';
import './style.css';
import Access from './Access';
import {
  accountSuffix,
  backend,
  listRecords,
  saveRecord,
  removeRecord,
  directory,
  importRecords,
} from './services/backend';
import CloudUsers from './CloudUsers';
import Backups from './Backups';
import Account from './Account';
import { RecoverySettings } from './Recovery';
import Messaging from './Messaging';
import TelegramSetup from './TelegramSetup';
import { useMobileMenu } from './useMobileMenu';
import { demoData } from './demo';
import { ageGroup } from './ageStats';
import { personalData, readPersonalSnapshot, savePersonalSnapshot } from './services/personalWorkspace';
import Teams from './Teams';
import UserManagement, { roles } from './Users';
import Audit from './Audit';
import Activities from './Activities';
import { PersonModal, TaskModal } from './components/RecordForms';

const ImportPeople = lazy(() => import('./ImportPeople'));
const Territory = lazy(() => import('./Territory'));
const Reports = lazy(() => import('./Reports'));
const TrendChart = lazy(() => import('./components/TrendChart'));

const nav = [
  ['dashboard', 'Resumen', LayoutDashboard],
  ['people', 'Personas', Users],
  ['teams', 'Equipos', UsersRound],
  ['activities', 'Actividades', CalendarDays],
  ['reports', 'Reportes', ChartNoAxesCombined],
  ['territory', 'Territorio', MapPin],
  ['users', 'Usuarios', UsersRound],
  ['audit', 'Historial', ClipboardList],
  ['settings', 'Configuración', Settings],
];

const fmt = d =>
  new Date(`${d}T12:00:00`).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const localDate = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

const csvCell = value => {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
};

const downloadCSV = (rows, columns, name) => {
  const csv =
    '\uFEFF' +
    [columns.map(c => csvCell(c[0])), ...rows.map(r => columns.map(c => csvCell(r[c[1]])))].map(
      a => a.join(';')
    ).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const initials = name =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(x => x[0])
    .join('')
    .toUpperCase();

function App({ member, mode = 'online', onDemo, onSwitchSpace }) {
  const spaceId = member.spaceId;
  const demo = mode === 'demo';
  const personal = mode === 'personal';
  const offline = demo || personal;
  const snapshot = useRef(null);

  const [storageError, setStorageError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [page, setPage] = useState(() =>
    window.location.hash === '#telegram' ? 'settings' : 'dashboard'
  );
  const [sidebar, setSidebar] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Todos');
  const [personTeam, setPersonTeam] = useState('');
  const [personZone, setPersonZone] = useState('');
  const [personParticipation, setPersonParticipation] = useState('');
  const [personAgeGroup, setPersonAgeGroup] = useState('');
  const [modal, setModal] = useState(null);
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState('');
  const [teamRows, setTeamRows] = useState([]);
  const [zoneRows, setZoneRows] = useState([]);
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const [showImport, setShowImport] = useState(false);

  const teams = teamRows.map(t => t.name);
  const zones = zoneRows.map(z => z.name);
  const admin = member.role === 'admin';
  const canWrite = member.role !== 'reader';
  const canDelete = admin || member.role === 'coordinator';
  const canVerify = admin || member.role === 'coordinator';
  const visibleNav = nav.filter(
    ([id]) => (id !== 'users' || (admin && !personal)) && (id !== 'audit' || admin || member.role === 'coordinator')
  );
  const { mobile, menuRef } = useMobileMenu(sidebar, setSidebar);
  const userInitials = initials(member.display_name || roles[member.role] || 'Usuario') || 'US';
  const todayStr = localDate();

  const refresh = async () => {
    setLoading(true);
    setLoadError('');
    try {
      if (offline) {
        if (personal) snapshot.current = readPersonalSnapshot();
        const data = personal ? personalData(snapshot.current) : demoData();
        setPeople(data.people);
        setTasks(data.tasks);
        setTeamRows(data.teams);
        setZoneRows(data.zones);
        setMembers(data.members);
        setEvents(data.events || []);
        setStorageError('');
        return;
      }
      const [p, t, g, z, m] = await Promise.all([
        listRecords('people', spaceId),
        listRecords('tasks', spaceId),
        listRecords('teams', spaceId),
        listRecords('zones', spaceId),
        directory(spaceId),
      ]);
      setPeople(p);
      setTasks(t);
      setTeamRows(g);
      setZoneRows(z);
      setMembers(m);
    } catch (e) {
      setLoadError(
        personal
          ? 'No se pudo abrir el espacio personal. Comprueba que el navegador permita guardar datos para este sitio.'
          : e.message
      );
    } finally {
      setLoading(false);
    }
  };

  const localEvent = (entity, action, record, fields = []) => {
    if (offline) {
      setEvents(e =>
        [
          {
            id: uid(),
            occurred_at: new Date().toISOString(),
            actor_name: personal ? 'Titular' : 'Administrador de simulación',
            entity,
            record_id: record.id || record.user_id || record.name,
            team: record.team || null,
            action,
            changed_fields: fields,
          },
          ...e,
        ].slice(0, 1000)
      );
    }
  };

  const reloadDirectory = async () => {
    if (!offline) setMembers(await directory(spaceId));
  };

  async function saveTeam(data, previous) {
    if (offline) {
      if (teamRows.some(t => t.name === data.name && t.id !== previous?.id)) {
        throw Error('Ya existe un equipo con ese nombre.');
      }
      const row = { ...data, id: previous?.id || uid() };
      setTeamRows(t => (previous ? t.map(x => (x.id === previous.id ? row : x)) : [...t, row]));
      if (previous) {
        setPeople(p => p.map(x => (x.team === previous.name ? { ...x, team: row.name } : x)));
        setTasks(p => p.map(x => (x.team === previous.name ? { ...x, team: row.name } : x)));
        setMembers(ms =>
          ms.map(m => ({ ...m, teams: m.teams.map(t => (t === previous.name ? row.name : t)) }))
        );
      }
      localEvent('nexo_teams', previous ? 'UPDATE' : 'INSERT', row, Object.keys(data));
      return;
    }
    await saveRecord('teams', data, previous?.id, undefined, spaceId);
    await refresh();
  }

  async function deleteTeam(team) {
    if (offline) {
      if (people.some(p => p.team === team.name) || tasks.some(p => p.team === team.name)) {
        throw Error('El equipo tiene personas o actividades. Reasígnalas antes de eliminarlo.');
      }
      setTeamRows(ts => ts.filter(t => t.id !== team.id));
      setMembers(ms => ms.map(m => ({ ...m, teams: m.teams.filter(t => t !== team.name) })));
      localEvent('nexo_teams', 'DELETE', team);
      return;
    }
    await removeRecord('teams', team.id, spaceId);
    await refresh();
  }

  async function changeMember(data) {
    if (offline) {
      setMembers(ms =>
        ms.some(m => m.user_id === data.user_id)
          ? ms.map(m => (m.user_id === data.user_id ? data : m))
          : [...ms, data]
      );
      setTasks(ts =>
        ts.map(t =>
          t.assignee_id === data.user_id &&
          (!data.active || (data.role !== 'admin' && !data.teams.includes(t.team)))
            ? { ...t, assignee_id: null }
            : t
        )
      );
      localEvent('nexo_members', 'UPDATE', data, Object.keys(data));
      return;
    }
    await reloadDirectory();
  }

  async function saveZone(data) {
    if (offline) {
      setZoneRows(zs =>
        zs.some(z => z.name === data.name)
          ? zs.map(z => (z.name === data.name ? data : z))
          : [...zs, data]
      );
      localEvent('nexo_zones', 'UPDATE', data, Object.keys(data));
      return;
    }
    await saveRecord(
      'zones',
      data,
      zoneRows.some(z => z.name === data.name) ? data.name : null,
      undefined,
      spaceId
    );
    setZoneRows(await listRecords('zones', spaceId));
  }

  async function importPeople(rows) {
    if (offline) {
      const added = rows.map(r => ({ ...r, id: uid(), created: localDate() }));
      setPeople(ps => [...added, ...ps]);
      added.forEach(r => localEvent('nexo_people', 'INSERT', r, Object.keys(r)));
      return;
    }
    try {
      await importRecords(rows, spaceId);
      setPeople(await listRecords('people', spaceId));
    } catch {
      throw Error(
        'No se importó ninguna fila. Revisa duplicados, fechas y permisos; recarga la lista antes de intentar de nuevo.'
      );
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (!personal || loading || loadError) return;
    try {
      snapshot.current = savePersonalSnapshot(snapshot.current, {
        people,
        tasks,
        teams: teamRows,
        zones: zoneRows,
        members,
        events,
      });
      setStorageError('');
    } catch (error) {
      setStorageError(
        error.name === 'QuotaExceededError' || error.name === 'SecurityError'
          ? 'El navegador no pudo guardar estos cambios. Exporta tus registros y actividades antes de salir.'
          : error.message
      );
    }
  }, [personal, loading, loadError, people, tasks, teamRows, zoneRows, members, events]);

  useEffect(() => {
    const navigate = () => {
      if (window.location.hash === '#telegram') {
        setPage('settings');
        setSidebar(false);
        requestAnimationFrame(() =>
          document.getElementById('telegram')?.scrollIntoView({ block: 'start' })
        );
      }
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const isClosedTask = t => t.status === 'Completada' || t.status === 'Verificada';
  const active = people.filter(p => p.status === 'Activo').length;
  const pending = tasks.filter(t => !isClosedTask(t)).length;
  const overdueCount = tasks.filter(t => !isClosedTask(t) && t.due < todayStr).length;

  const query = search.trim().toLowerCase();
  const queryDigits = search.replace(/[^0-9]/g, '');
  const filtered = people.filter(p => {
    const matchesText =
      !query ||
      `${p.name} ${p.email} ${p.phone || ''} ${p.zone} ${p.neighborhood || ''} ${p.team} ${p.consent_purpose || ''} ${p.participation || ''}`
        .toLowerCase()
        .includes(query) ||
      (queryDigits.length >= 3 && (p.phone || '').replace(/[^0-9]/g, '').includes(queryDigits));
    return (
      matchesText &&
      (status === 'Todos' || p.status === status) &&
      (!personTeam || p.team === personTeam) &&
      (!personZone || p.zone === personZone) &&
      (!personParticipation || (p.participation || 'Por confirmar') === personParticipation) &&
      (!personAgeGroup || ageGroup(p.age) === personAgeGroup)
    );
  });

  const hasPeopleFilters = Boolean(
    search.trim() ||
      status !== 'Todos' ||
      personTeam ||
      personZone ||
      personParticipation ||
      personAgeGroup
  );

  const growth = Object.entries(
    people.reduce((dates, p) => ({ ...dates, [p.created]: (dates[p.created] || 0) + 1 }), {})
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ name: fmt(date), value }));

  const counts = zones.map(z => ({ name: z, value: people.filter(p => p.zone === z).length }));
  const notify = m => setToast(m);

  const changePage = v => {
    setPage(v);
    setSearch('');
    setStatus('Todos');
    setPersonTeam('');
    setPersonZone('');
    setPersonParticipation('');
    setPersonAgeGroup('');
    setSidebar(false);
  };

  const openPerson = p => {
    if (!teams.length || !zones.length) {
      notify('Crea al menos un equipo y una zona antes de registrar personas.');
      return;
    }
    if (!canWrite) {
      notify('Tu cuenta tiene acceso de lectura.');
      return;
    }
    setEditing(p || null);
    setModal('person');
  };

  const mutate = async fn => {
    if (busy) return;
    if (member.role === 'reader') {
      notify('Tu cuenta tiene acceso de lectura.');
      return;
    }
    setBusy(true);
    try {
      await fn();
      setModal(null);
      setEditing(null);
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };

  const savePerson = data =>
    mutate(async () => {
      const row = offline
        ? { ...data, id: editing?.id || uid(), created: editing?.created || localDate() }
        : await saveRecord('people', data, editing?.id, editing?.updated_at, spaceId);
      localEvent('nexo_people', editing ? 'UPDATE' : 'INSERT', row, Object.keys(data));
      setPeople(ps => (editing ? ps.map(p => (p.id === row.id ? row : p)) : [row, ...ps]));
      notify('Registro guardado');
    });

  const saveTask = data =>
    mutate(async () => {
      const row = offline
        ? { ...data, id: editing?.id || uid() }
        : await saveRecord('tasks', data, editing?.id, editing?.updated_at, spaceId);
      localEvent('nexo_tasks', editing ? 'UPDATE' : 'INSERT', row, Object.keys(data));
      setTasks(ts => (editing ? ts.map(t => (t.id === row.id ? row : t)) : [row, ...ts]));
      notify('Actividad guardada');
    });

  const quickTaskStatus = (task, nextStatus) =>
    mutate(async () => {
      const row = offline
        ? { ...task, status: nextStatus }
        : await saveRecord('tasks', { status: nextStatus }, task.id, task.updated_at, spaceId);
      localEvent('nexo_tasks', 'UPDATE', row, ['status']);
      setTasks(ts => ts.map(t => (t.id === row.id ? row : t)));
      notify(`Actividad marcada como ${nextStatus}`);
    });

  const deletePerson = p => {
    if (window.confirm(`¿Eliminar el registro de ${p.name}?`)) {
      mutate(async () => {
        if (!offline) await removeRecord('people', p.id, spaceId);
        localEvent('nexo_people', 'DELETE', p);
        setPeople(ps => ps.filter(x => x.id !== p.id));
        notify('Registro eliminado');
      });
    }
  };

  const deleteZone = async zoneName => {
    if (people.some(p => p.zone === zoneName) || tasks.some(t => t.zone === zoneName)) {
      throw Error('La zona tiene personas o actividades. Reasígnalas antes de eliminarla.');
    }
    if (offline) {
      setZoneRows(zs => zs.filter(z => z.name !== zoneName));
      localEvent('nexo_zones', 'DELETE', { name: zoneName });
      notify('Zona eliminada');
      return;
    }
    await removeRecord('zones', zoneName, spaceId);
    setZoneRows(await listRecords('zones', spaceId));
    notify('Zona eliminada');
  };

  const revokePersonConsent = person => {
    if (
      !window.confirm(
        `¿Registrar la revocación de consentimiento de ${person.name}? Su estado cambiará a Inactivo y quedará constancia en el historial.`
      )
    ) {
      return;
    }
    mutate(async () => {
      const revokedAt = new Date().toISOString();
      const patch = {
        consent: false,
        status: 'Inactivo',
        consent_revoked_at: revokedAt,
      };
      const row = offline
        ? { ...person, ...patch }
        : await saveRecord('people', patch, person.id, person.updated_at, spaceId);
      localEvent('nexo_people', 'UPDATE', row, ['consent', 'status', 'consent_revoked_at']);
      setPeople(ps => ps.map(p => (p.id === row.id ? row : p)));
      notify('Consentimiento revocado y registro marcado como inactivo');
    });
  };
  const deleteTask = t => {
    if (window.confirm(`¿Eliminar la actividad "${t.name}"?`)) {
      mutate(async () => {
        if (!offline) await removeRecord('tasks', t.id, spaceId);
        localEvent('nexo_tasks', 'DELETE', t);
        setTasks(ts => ts.filter(x => x.id !== t.id));
        notify('Actividad eliminada');
      });
    }
  };

  if (loading || loadError) {
    return (
      <main className="access">
        <h1>Nexo Gestión</h1>
        <p role="status">{loadError || 'Cargando registros…'}</p>
        {loadError && <button onClick={refresh}>Reintentar</button>}
        <button onClick={() => (offline ? leaveWorkspace() : backend.auth.signOut())}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  function leaveWorkspace() {
    if (storageError && !window.confirm('Hay cambios sin guardar. ¿Salir de todos modos?')) return;
    onDemo();
  }

  const downloadPeople = () => {
    const rows = filtered.map(p => ({
      ...p,
      age_value: p.age ?? '',
      neighborhood_value: p.neighborhood || '',
      participation_value: p.participation || 'Por confirmar',
      consent_date: (p.consent_at || p.created || '').slice(0, 10),
    }));
    downloadCSV(
      rows,
      [
        ['Nombre', 'name'],
        ['Teléfono', 'phone'],
        ['Correo', 'email'],
        ['Edad', 'age_value'],
        ['Comuna / Zona', 'zone'],
        ['Barrio', 'neighborhood_value'],
        ['Equipo', 'team'],
        ['Estado', 'status'],
        ['Confirmación', 'participation_value'],
        ['Fecha registro', 'created'],
        ['Fecha consentimiento', 'consent_date'],
        ['Finalidad', 'consent_purpose'],
      ],
      'nexo-personas.csv'
    );
  };

  return (
    <div className="shell">
      <aside
        ref={menuRef}
        aria-label="Menú principal"
        inert={mobile && !sidebar}
        className={'sidebar ' + (sidebar ? 'shown' : '')}
      >
        <div className="brand">
          <div className="brand-logo">
            <Activity size={24} strokeWidth={2.6} />
          </div>
          <div>
            <strong>
              Nexo<span>Gestión</span>
            </strong>
            <small>Personas y actividades</small>
          </div>
          <button
            className="close-mobile iconbtn"
            onClick={() => setSidebar(false)}
            aria-label="Cerrar menú"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-label">ORGANIZACIÓN</div>
        <nav>
          {visibleNav
            .filter(([id]) => id !== 'settings')
            .map(([id, label, Icon]) => (
              <button
                key={id}
                className={'nav-item ' + (page === id ? 'selected' : '')}
                onClick={() => changePage(id)}
              >
                <Icon size={19} />
                <span>{label}</span>
                {page === id && <i />}
              </button>
            ))}
        </nav>

        <div className="sidebar-label space-label">SISTEMA</div>
        <nav>
          <button
            className={'nav-item ' + (page === 'settings' ? 'selected' : '')}
            onClick={() => changePage('settings')}
          >
            <Settings size={19} />
            Configuración
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy">
            <ShieldCheck size={20} />
            <div>
              <strong>{personal ? 'Espacio personal' : 'Base de la organización'}</strong>
              <p>
                {personal
                  ? 'Guardado en este navegador'
                  : demo
                  ? 'Ejemplos temporales'
                  : 'Guardados en el servidor'}
              </p>
            </div>
          </div>
          <div className="user">
            <div className="avatar administrator">{userInitials}</div>
            <div>
              <strong>{member.display_name || roles[member.role] || 'Miembro'}</strong>
              <small>{member.user.email.replace(accountSuffix, '')}</small>
            </div>
            <ChevronDown size={16} />
          </div>
        </div>
      </aside>

      {sidebar && <div className="overlay" onClick={() => setSidebar(false)} />}

      <main className="workspace" inert={mobile && sidebar}>
        <header className="topbar">
          <div className="top-left">
            <button
              className="iconbtn hamburger"
              onClick={() => setSidebar(true)}
              aria-label="Abrir menú"
              aria-expanded={sidebar}
            >
              <Menu size={22} />
            </button>
            <span className="crumb">{member.name || 'Espacio de trabajo'}</span>
            <ChevronRight size={14} className="muted" />
            <strong>{nav.find(n => n[0] === page)?.[1]}</strong>
          </div>
          <div className="top-actions">
            {onSwitchSpace && (
              <button className="secondary mode-toggle" onClick={onSwitchSpace}>
                Mis espacios
              </button>
            )}
            <button
              className="secondary mode-toggle"
              onClick={offline ? leaveWorkspace : onDemo}
            >
              {personal ? 'Salir del espacio personal' : demo ? 'Salir de simulación' : 'Ver simulación'}
            </button>
            <button
              className="iconbtn"
              onClick={() =>
                personal
                  ? storageError && !window.confirm('¿Descartar cambios sin guardar y volver a cargar?')
                    ? undefined
                    : refresh()
                  : demo
                  ? refresh()
                  : refresh().then(() => notify('Datos actualizados'))
              }
              aria-label="Actualizar datos"
            >
              <RefreshCw size={19} />
            </button>
            <div className="avatar administrator avatar-small">{userInitials}</div>
          </div>
        </header>

        <div className="content">
          {personal && (
            <div className="notice personal-notice">
              <strong>Espacio personal</strong>
              <p>
                Los datos quedan en este navegador. Exporta tus registros antes de cambiar de
                dispositivo o borrar los datos del sitio.
              </p>
            </div>
          )}
          {storageError && (
            <p role="alert" className="notice">
              {storageError}
            </p>
          )}
          {demo && (
            <div className="simulation-banner" role="status">
              <strong>Simulación · datos ficticios</strong>
              <p>
                Puedes registrar, editar y eliminar ejemplos. Los cambios duran hasta salir y no se
                guardan en la base real.
              </p>
              <button className="secondary" onClick={refresh}>
                Reiniciar ejemplos
              </button>
            </div>
          )}

          {page === 'dashboard' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">HOY</div>
                  <h1>Resumen</h1>
                  <p>Personas, equipos y trabajo pendiente.</p>
                </div>
                <button className="primary" onClick={() => openPerson(null)}>
                  <Plus size={17} />
                  Nuevo registro
                </button>
              </div>

              <div className="stats">
                <Stat
                  title="Personas registradas"
                  value={people.length}
                  icon={Users}
                  note="Registros de la organización"
                  color="teal"
                />
                <Stat
                  title="Registros activos"
                  value={active}
                  icon={CheckCircle2}
                  note={`${people.length ? Math.round((100 * active) / people.length) : 0}% del total`}
                  color="blue"
                />
                <Stat
                  title="Equipos de trabajo"
                  value={teams.length}
                  icon={UsersRound}
                  note="Áreas configuradas"
                  color="violet"
                />
                <Stat
                  title="Actividades pendientes"
                  value={pending}
                  icon={ClipboardList}
                  note={overdueCount > 0 ? `${overdueCount} vencidas · por gestionar` : 'Por gestionar'}
                  color="orange"
                />
              </div>

              <div className="dashboard-grid">
                <section className="panel trend">
                  <PanelTitle
                    title="Registros por fecha"
                    subtitle="Cantidad de registros creados cada día"
                  />
                  <div className="chart">
                    <Suspense fallback={<p className="empty">Cargando gráfica…</p>}>
                      <TrendChart data={growth} />
                    </Suspense>
                  </div>
                </section>
                <section className="panel zones">
                  <PanelTitle
                    title="Distribución por zona"
                    subtitle="Registros agrupados por comuna / zona"
                  />
                  <div className="zone-bars">
                    {counts.map(c => (
                      <div className="zone-row" key={c.name}>
                        <div className="zone-name">
                          <span>{c.name}</span>
                          <strong>{c.value}</strong>
                        </div>
                        <div className="track">
                          <div
                            style={{ width: `${(c.value / Math.max(1, people.length)) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button className="inline-link" onClick={() => changePage('reports')}>
                    Ver todos los reportes <ArrowUpRight size={16} />
                  </button>
                </section>
              </div>

              <div className="dashboard-grid lower">
                <section className="panel">
                  <PanelTitle
                    title="Registros recientes"
                    subtitle="Últimos registros"
                    action={
                      <button className="text-button" onClick={() => changePage('people')}>
                        Ver todos <ArrowUpRight size={15} />
                      </button>
                    }
                  />
                  <PeopleTable
                    people={[...people].sort((a, b) => b.created.localeCompare(a.created)).slice(0, 5)}
                    compact
                    onEdit={canWrite ? openPerson : null}
                  />
                </section>
                <section className="panel">
                  <PanelTitle
                    title="Bitácora de esta semana"
                    subtitle="Seguimiento de actividades pendientes"
                    action={
                      <button className="text-button" onClick={() => changePage('activities')}>
                        Ver todas <ArrowUpRight size={15} />
                      </button>
                    }
                  />
                  <div className="activity-preview">
                    {tasks
                      .filter(t => !isClosedTask(t))
                      .sort((a, b) => a.due.localeCompare(b.due))
                      .slice(0, 4)
                      .map(t => (
                        <div className="activity-line" key={t.id}>
                          <div className="date-icon">
                            <CalendarDays size={19} />
                          </div>
                          <div>
                            <strong>{t.name}</strong>
                            <small>
                              {t.team}
                              {t.zone ? ` · ${t.zone}` : ''} · {fmt(t.due)}
                            </small>
                          </div>
                          <span
                            className={'status ' + (t.status === 'En progreso' ? 'progress' : 'pending')}
                          >
                            {t.status}
                          </span>
                        </div>
                      ))}
                    {pending === 0 && <div className="empty">No hay actividades pendientes.</div>}
                  </div>
                </section>
              </div>
            </>
          )}

          {page === 'people' && (
            <>
              <PageHead
                eyebrow="CONTACTOS"
                title="Personas"
                desc="Contactos y datos autorizados de tu organización."
                button="Nueva persona"
                onClick={() => openPerson(null)}
              />
              <div className="summary-inline">
                <span>
                  <Users size={17} />
                  {people.length} registros
                </span>
                <span>
                  <CheckCircle2 size={17} />
                  {active} activos
                </span>
              </div>
              <section className="panel table-panel">
                <div className="toolbar filter-toolbar">
                  <div className="searchbox">
                    <Search size={18} />
                    <input
                      placeholder="Buscar por nombre, teléfono, comuna, barrio o equipo..."
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      aria-label="Buscar personas"
                    />
                  </div>
                  <select
                    value={personTeam}
                    onChange={e => setPersonTeam(e.target.value)}
                    aria-label="Filtrar personas por equipo"
                  >
                    <option value="">Todos los equipos</option>
                    {teams.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select
                    value={personZone}
                    onChange={e => setPersonZone(e.target.value)}
                    aria-label="Filtrar personas por zona"
                  >
                    <option value="">Todas las comunas</option>
                    {zones.map(z => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                  <select
                    value={personParticipation}
                    onChange={e => setPersonParticipation(e.target.value)}
                    aria-label="Filtrar por confirmación"
                  >
                    <option value="">Confirmación: Todas</option>
                    <option value="Sí">Sí</option>
                    <option value="Tal vez">Tal vez</option>
                    <option value="No">No</option>
                    <option value="Por confirmar">Por confirmar</option>
                  </select>
                  <select
                    value={personAgeGroup}
                    onChange={e => setPersonAgeGroup(e.target.value)}
                    aria-label="Filtrar por grupo de edad"
                  >
                    <option value="">Edad: Todas</option>
                    <option value="Jóvenes (18–28)">Jóvenes (18–28)</option>
                    <option value="Adultos (29–59)">Adultos (29–59)</option>
                    <option value="Adultos mayores (60+)">Adultos mayores (60+)</option>
                    <option value="Sin edad">Sin edad</option>
                  </select>
                  <select
                    value={status}
                    onChange={e => setStatus(e.target.value)}
                    aria-label="Filtrar por estado"
                  >
                    <option>Todos</option>
                    <option>Activo</option>
                    <option>Pendiente</option>
                    <option>Inactivo</option>
                  </select>
                  {hasPeopleFilters && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setSearch('');
                        setStatus('Todos');
                        setPersonTeam('');
                        setPersonZone('');
                        setPersonParticipation('');
                        setPersonAgeGroup('');
                      }}
                    >
                      Limpiar filtros
                    </button>
                  )}
                  {canWrite && (
                    <button className="secondary" onClick={() => setShowImport(v => !v)}>
                      Importar CSV / Excel
                    </button>
                  )}
                  <button className="secondary" onClick={downloadPeople}>
                    <Download size={17} />
                    Exportar CSV
                  </button>
                </div>

                {showImport && canWrite && (
                  <Suspense fallback={<p>Cargando importador…</p>}>
                    <ImportPeople
                      teams={teams}
                      zones={zones}
                      existing={people}
                      onImport={importPeople}
                    />
                  </Suspense>
                )}

                <PeopleTable
                  people={filtered}
                  onEdit={canWrite ? openPerson : null}
                  onDelete={canDelete ? deletePerson : null}
                />
                <div className="table-footer">
                  Mostrando {filtered.length} de {people.length} registros
                </div>
              </section>
            </>
          )}

          {page === 'teams' && (
            <Teams
              teams={teamRows}
              people={people}
              members={members}
              admin={admin}
              onSave={saveTeam}
              onDelete={deleteTeam}
              onView={t => {
                changePage('people');
                setPersonTeam(t);
              }}
            />
          )}

          {page === 'users' &&
            admin &&
            (spaceId ? (
              <CloudUsers
                spaceId={spaceId}
                members={members}
                teams={teamRows}
                onChange={reloadDirectory}
              />
            ) : (
              <UserManagement
                members={members}
                teams={teamRows}
                demo={demo}
                onChange={changeMember}
              />
            ))}

          {page === 'audit' && (admin || member.role === 'coordinator') && (
            <Audit
              local={offline}
              events={events}
              spaceId={spaceId}
              people={people}
              tasks={tasks}
              teams={teamRows}
              members={members}
            />
          )}

          {page === 'territory' && (
            <Suspense fallback={<p role="status">Cargando mapa…</p>}>
              <Territory
                zones={zoneRows}
                people={people}
                tasks={tasks}
                admin={admin}
                onSave={saveZone}
                onDeleteZone={deleteZone}
              />
            </Suspense>
          )}

          {page === 'activities' && (
            <Activities
              tasks={tasks}
              teams={teams}
              zones={zones}
              members={members}
              currentUserId={member.user?.id}
              canWrite={canWrite}
              canDelete={canDelete}
              canVerify={canVerify}
              today={todayStr}
              fmt={fmt}
              downloadCSV={downloadCSV}
              onNew={() => {
                if (!canWrite) {
                  notify('Tu cuenta tiene acceso de lectura.');
                  return;
                }
                setEditing(null);
                setModal('task');
              }}
              onEdit={t => {
                setEditing(t);
                setModal('task');
              }}
              onDelete={deleteTask}
              onQuickStatus={quickTaskStatus}
            />
          )}

          {page === 'reports' && (
            <Suspense fallback={<p role="status">Cargando reportes…</p>}>
              <Reports
                people={people}
                tasks={tasks}
                teams={teams}
                members={members}
                demo={demo}
                downloadCSV={downloadCSV}
              />
            </Suspense>
          )}

          {page === 'settings' && (
            <>
              <PageHead
                eyebrow="CUENTA"
                title="Configuración"
                desc="Acceso y recuperación de los datos de la organización."
              />
              <section className="panel settings-panel">
                <h2>{personal ? 'Almacenamiento personal' : 'Tu cuenta'}</h2>
                {personal ? (
                  <p>
                    Espacio individual guardado en este navegador. Para exportar tus datos, usa
                    Reportes.
                  </p>
                ) : (
                  <>
                    <p>{member.user.email.replace(accountSuffix, '')}</p>
                    <p>Permiso: {roles[member.role] || member.role}</p>
                  </>
                )}
                <button
                  className="secondary"
                  onClick={() => (offline ? leaveWorkspace() : backend.auth.signOut())}
                >
                  {personal ? 'Salir del espacio personal' : 'Cerrar sesión'}
                </button>
                {!offline && (
                  <>
                    <Account email={member.user.email} />
                    <RecoverySettings />
                  </>
                )}
              </section>
              {member.role === 'admin' && !offline && !spaceId && (
                <>
                  <TelegramSetup people={people} tasks={tasks} />
                  <Backups onRestore={refresh} />
                  <Messaging />
                </>
              )}
              {member.role === 'admin' && !offline && spaceId && (
                <Backups spaceId={spaceId} onRestore={refresh} />
              )}
              {demo && (
                <p>
                  Las copias y los envíos programados se configuran en el modo real. En simulación no
                  se conecta ningún canal externo.
                </p>
              )}
            </>
          )}
        </div>
      </main>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}

      {modal === 'person' && (
        <PersonModal
          teams={teams}
          zones={zones}
          busy={busy}
          initial={editing}
          spaceId={spaceId}
          canQueryConsent={!offline}
          onRevokeConsent={revokePersonConsent}
          onClose={() => {
            setModal(null);
            setEditing(null);
          }}
          onSave={savePerson}
        />
      )}

      {modal === 'task' && (
        <TaskModal
          teams={teams}
          zones={zones}
          members={members}
          busy={busy}
          canVerify={canVerify}
          initial={editing}
          onClose={() => {
            setModal(null);
            setEditing(null);
          }}
          onSave={saveTask}
        />
      )}
    </div>
  );
}

function Stat({ title, value, icon: Icon, note, color }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <div className={'stat-icon ' + color}>
          <Icon size={20} />
        </div>
      </div>
      <strong>{value.toLocaleString('es-CO')}</strong>
      <small>{note}</small>
      <div className="stat-foot">
        <span className="foot-dot" />
        Estado actual
      </div>
    </div>
  );
}

function PanelTitle({ title, subtitle, action }) {
  return (
    <div className="panel-heading">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function PageHead({ eyebrow, title, desc, button, onClick }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {button && (
        <button className="primary" onClick={onClick}>
          <Plus size={17} />
          {button}
        </button>
      )}
    </div>
  );
}

function PeopleTable({ people, compact = false, onEdit, onDelete }) {
  return (
    <div className="table-scroll">
      <table className={compact ? '' : 'responsive-table'}>
        <thead>
          <tr>
            <th>PERSONA</th>
            <th>EQUIPO</th>
            {!compact && <th>COMUNA / BARRIO</th>}
            <th>ESTADO</th>
            {!compact && <th>REGISTRO</th>}
            <th>ACCIONES</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p, i) => {
            const part = p.participation || '';
            const partClass =
              part === 'Sí' ? 'pill-yes' : part === 'Tal vez' ? 'pill-maybe' : part === 'No' ? 'pill-no' : '';
            return (
              <tr key={p.id}>
                <td data-label="Persona">
                  <div className="person-cell">
                    <div className={'avatar tone-' + (i % 4)}>{initials(p.name)}</div>
                    <div>
                      <div className="person-name-row">
                        <strong>{p.name}</strong>
                        {p.age ? <span className="age-chip">{p.age} años</span> : null}
                      </div>
                      {p.email ? (
                        <small>{p.email}</small>
                      ) : (
                        <small className="muted">Sin correo</small>
                      )}
                      {!compact && p.phone && <small className="person-phone">{p.phone}</small>}
                    </div>
                  </div>
                </td>
                <td data-label="Equipo">{p.team}</td>
                {!compact && (
                  <td data-label="Comuna / Barrio">
                    <div className="location-stack">
                      <span className="location-cell">
                        <MapPin size={14} />
                        {p.zone}
                      </span>
                      {p.neighborhood && <small className="muted">{p.neighborhood}</small>}
                    </div>
                  </td>
                )}
                <td data-label="Estado">
                  <div className="status-stack">
                    <span
                      className={
                        'status ' +
                        (p.status === 'Activo'
                          ? 'active'
                          : p.status === 'Pendiente'
                          ? 'pending'
                          : 'inactive')
                      }
                    >
                      {p.status}
                    </span>
                    {!compact && part && part !== 'Por confirmar' && (
                      <span className={`part-pill ${partClass}`}>{part}</span>
                    )}
                    {(p.consent === false || p.consent_revoked_at) && (
                      <span className="status revoked">Revocado</span>
                    )}
                  </div>
                </td>
                {!compact && <td data-label="Registro">{fmt(p.created)}</td>}
                <td data-label="Acciones">
                  <div className="action-icons">
                    {onEdit && (
                      <button
                        className="iconbtn"
                        title="Editar"
                        aria-label={'Editar ' + p.name}
                        onClick={() => onEdit(p)}
                      >
                        <Pencil size={16} />
                      </button>
                    )}
                    {!compact && onDelete && (
                      <button
                        className="iconbtn danger"
                        aria-label={'Eliminar ' + p.name}
                        title="Eliminar"
                        onClick={() => onDelete(p)}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {people.length === 0 && <div className="empty">No encontramos registros para mostrar.</div>}
    </div>
  );
}

function Runtime() {
  const [mode, setMode] = useState('online');
  if (mode !== 'online') {
    const display_name = mode === 'personal' ? 'Titular' : 'Administrador de simulación';
    return (
      <App
        key={mode}
        mode={mode}
        member={{ role: 'admin', display_name, user: { id: mode, email: '' } }}
        onDemo={() => setMode('online')}
      />
    );
  }
  return (
    <Access onDemo={() => setMode('demo')} onPersonal={() => setMode('personal')}>
      {(member, switchSpace) => (
        <App
          key={member.user.id + ':' + (member.spaceId || 'legacy')}
          member={member}
          onSwitchSpace={switchSpace}
          onDemo={() => setMode('demo')}
        />
      )}
    </Access>
  );
}

createRoot(document.getElementById('root')).render(<Runtime />);
