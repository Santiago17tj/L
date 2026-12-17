import React, { useState } from 'react';
import { backend, rpc } from './services/backend';

export const roles = {
  admin: 'Administrador',
  coordinator: 'Coordinador',
  operator: 'Operador',
  reader: 'Lector',
  editor: 'Operador (anterior)',
};

export default function Users({ members, teams, demo, onChange }) {
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('operator');
  const [active, setActive] = useState(true);
  const [assigned, setAssigned] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [credentials, setCredentials] = useState(null);

  function edit(m) {
    setEditing(m);
    setName(m.display_name);
    setEmail(m.email || '');
    setRole(m.role === 'editor' ? 'operator' : m.role);
    setActive(m.active);
    setAssigned(m.teams || []);
    setCredentials(null);
  }

  function reset() {
    setEditing(null);
    setName('');
    setEmail('');
    setRole('operator');
    setActive(true);
    setAssigned([]);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    setCredentials(null);
    try {
      const data = {
        user_id: editing?.user_id || crypto.randomUUID(),
        display_name: name.trim(),
        email: email.trim(),
        role,
        active,
        teams: assigned,
      };
      if (demo) {
        await onChange(data);
      } else if (editing) {
        await rpc('nexo_member_save', {
          p_user: editing.user_id,
          p_name: data.display_name,
          p_role: role,
          p_active: active,
          p_teams: assigned,
        });
        await onChange();
      } else {
        const { data: result, error } = await backend.functions.invoke('nexo-users', {
          body: { email: data.email, name: data.display_name, role, teams: assigned },
        });
        if (error || result?.error) {
          throw Error(result?.error || 'No se pudo crear la cuenta. Revisa si el correo ya existe.');
        }
        setCredentials(result);
        await onChange();
      }
      reset();
      setMessage(demo ? 'Usuario de simulación guardado' : 'Usuario guardado');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Usuarios y permisos</h1>
          <p>
            El administrador puede ver toda la organización. Los demás roles acceden solo a los
            equipos asignados.
          </p>
        </div>
      </div>

      <section className="panel settings-panel">
        <h2>{editing ? 'Editar usuario' : 'Crear usuario'}</h2>
        <form className="operation-form" onSubmit={submit}>
          <label>
            Nombre visible
            <input
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </label>
          <label>
            Correo de acceso
            <input
              required
              type="email"
              maxLength={254}
              disabled={!!editing}
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </label>
          <label>
            Rol
            <select value={role} onChange={e => setRole(e.target.value)}>
              {Object.entries(roles)
                .filter(([key]) => key !== 'editor')
                .map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
            </select>
          </label>
          <p>
            Coordinador: registra, edita y elimina. Operador: registra y edita. Lector: consulta.
            Los permisos se aplican en el servidor.
          </p>
          <fieldset>
            <legend>Equipos permitidos</legend>
            {teams.map(t => (
              <label className="checkline" key={t.id}>
                <input
                  type="checkbox"
                  checked={assigned.includes(t.name)}
                  onChange={e =>
                    setAssigned(a =>
                      e.target.checked ? [...a, t.name] : a.filter(x => x !== t.name)
                    )
                  }
                />
                {t.name}
              </label>
            ))}
          </fieldset>
          {role === 'admin' && (
            <p>Los administradores tienen acceso a todos los equipos, aunque no marques ninguno.</p>
          )}
          {editing && (
            <label className="checkline">
              <input
                type="checkbox"
                checked={active}
                onChange={e => setActive(e.target.checked)}
              />
              Cuenta activa
            </label>
          )}
          <p>
            Las cuentas nuevas reciben una contraseña aleatoria que solo se muestra al crearlas.
            Entrégala de forma privada al titular; podrá cambiarla en Configuración. No se envían
            correos automáticamente. El correo de una cuenta existente se cambia desde su propia
            cuenta.
          </p>
          <div>
            <button className="primary" disabled={busy}>
              Guardar usuario
            </button>{' '}
            {editing && (
              <button className="secondary" type="button" onClick={reset}>
                Cancelar edición
              </button>
            )}
          </div>
        </form>
        <p role="status">{message}</p>
        {credentials && (
          <div className="notice credential-box">
            <div>
              <strong>Guarda estas credenciales; no volverán a mostrarse.</strong>
              <p>{credentials.email}</p>
              <label>
                Contraseña temporal
                <input readOnly value={credentials.temporary_password} />
              </label>
              <button onClick={() => setCredentials(null)}>Ocultar credenciales</button>
            </div>
          </div>
        )}
      </section>

      <section className="panel table-scroll">
        <table className="responsive-table">
          <thead>
            <tr>
              <th>USUARIO</th>
              <th>ROL</th>
              <th>EQUIPOS</th>
              <th>ACCESO</th>
              <th>ACCIÓN</th>
            </tr>
          </thead>
          <tbody>
            {members.map(m => (
              <tr key={m.user_id}>
                <td data-label="Usuario">
                  <strong>{m.display_name}</strong>
                  <div>{m.email}</div>
                </td>
                <td data-label="Rol">{roles[m.role]}</td>
                <td data-label="Equipos">
                  {m.role === 'admin' ? 'Todos' : m.teams.join(', ') || 'Sin equipos'}
                </td>
                <td data-label="Acceso">{m.active ? 'Activo' : 'Inactivo'}</td>
                <td data-label="Acción">
                  <button className="secondary" onClick={() => edit(m)}>
                    Editar {m.display_name}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
