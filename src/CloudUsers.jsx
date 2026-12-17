import React, { useEffect, useState } from 'react';
import { rpc } from './services/backend';
import { roles } from './Users';

export default function CloudUsers({ spaceId, members, teams, onChange }) {
  const [team, setTeam] = useState('');
  const [role, setRole] = useState('operator');
  const [link, setLink] = useState('');
  const [invites, setInvites] = useState([]);
  const [editing, setEditing] = useState(null);
  const [editRole, setEditRole] = useState('operator');
  const [editTeamIds, setEditTeamIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function load() {
    setInvites(await rpc('nexo_cloud_invites', { p_space: spaceId }));
  }

  useEffect(() => {
    load().catch(error => setMessage(error.message));
  }, [spaceId]);

  async function run(action) {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function invite(event) {
    event.preventDefault();
    run(async () => {
      const token = await rpc('nexo_cloud_invite_create', {
        p_space: spaceId,
        p_team: team,
        p_role: role,
      });
      setLink(window.location.origin + '/#invitar=' + token);
      await load();
    });
  }

  function revoke(id) {
    run(async () => {
      await rpc('nexo_cloud_invite_revoke', { p_space: spaceId, p_invite: id });
      setLink('');
      await load();
      setMessage('Invitación revocada.');
    });
  }

  function startEdit(member) {
    setEditing(member);
    setEditRole(member.role);
    const ids = teams.filter(t => member.teams?.includes(t.name)).map(t => t.id);
    setEditTeamIds(ids);
    setMessage('');
  }

  function saveMember(event) {
    event.preventDefault();
    if (!editing) return;
    run(async () => {
      await rpc('nexo_cloud_member_save', {
        p_space: spaceId,
        p_user: editing.user_id,
        p_role: editRole,
        p_teams: editTeamIds,
      });
      setEditing(null);
      await onChange();
      setMessage('Permisos del miembro actualizados.');
    });
  }

  function remove(member) {
    if (!window.confirm('¿Retirar el acceso de ' + member.display_name + ' a este espacio?')) {
      return;
    }
    run(async () => {
      await rpc('nexo_cloud_member_remove', { p_space: spaceId, p_user: member.user_id });
      if (editing?.user_id === member.user_id) setEditing(null);
      await onChange();
      setMessage('Acceso retirado.');
    });
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Usuarios y permisos</h1>
          <p>Invita personas o ajusta el rol y los equipos de cada colaborador.</p>
        </div>
      </div>

      <section className="panel settings-panel">
        <h2>Invitar al equipo</h2>
        <form className="operation-form" onSubmit={invite}>
          <label>
            Equipo de la invitación
            <select required value={team} onChange={event => setTeam(event.target.value)}>
              <option value="">Selecciona un equipo</option>
              {teams.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rol de la invitación
            <select value={role} onChange={event => setRole(event.target.value)}>
              <option value="operator">Operador</option>
              <option value="coordinator">Coordinador</option>
              <option value="reader">Lector</option>
            </select>
          </label>
          <p>El enlace vence en 7 días y solo puede usarlo una persona. Compártelo en privado.</p>
          <button className="primary" disabled={busy || !team}>
            Generar enlace de invitación
          </button>
        </form>

        {link && (
          <div className="notice">
            <label>
              Enlace de invitación
              <input readOnly value={link} onFocus={event => event.target.select()} />
            </label>
            <button
              className="secondary"
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(link);
                  setMessage('Enlace copiado.');
                })
              }
            >
              Copiar enlace
            </button>
          </div>
        )}

        <p role="status">{message}</p>

        {invites.length > 0 && (
          <>
            <h3>Invitaciones pendientes</h3>
            {invites.map(item => (
              <div className="setting-row" key={item.id}>
                <span>
                  {item.team} · {roles[item.role]} · vence{' '}
                  {new Date(item.expires_at).toLocaleDateString('es-CO', {
                    timeZone: 'America/Bogota',
                  })}
                </span>
                <button className="secondary" disabled={busy} onClick={() => revoke(item.id)}>
                  Revocar enlace
                </button>
              </div>
            ))}
          </>
        )}
      </section>

      {editing && (
        <section className="panel settings-panel">
          <h2>Editar miembro: {editing.display_name}</h2>
          <form className="operation-form" onSubmit={saveMember}>
            <label>
              Rol
              <select value={editRole} onChange={e => setEditRole(e.target.value)}>
                <option value="operator">Operador</option>
                <option value="coordinator">Coordinador</option>
                <option value="reader">Lector</option>
              </select>
            </label>
            <fieldset>
              <legend>Equipos permitidos</legend>
              {teams.map(t => (
                <label className="checkline" key={t.id}>
                  <input
                    type="checkbox"
                    checked={editTeamIds.includes(t.id)}
                    onChange={e =>
                      setEditTeamIds(ids =>
                        e.target.checked ? [...ids, t.id] : ids.filter(x => x !== t.id)
                      )
                    }
                  />
                  {t.name}
                </label>
              ))}
            </fieldset>
            <div className="share-actions">
              <button className="primary" disabled={busy}>
                Guardar permisos
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="panel table-scroll">
        <table className="responsive-table">
          <thead>
            <tr>
              <th>PERSONA</th>
              <th>ROL</th>
              <th>EQUIPOS</th>
              <th>ACCESO</th>
            </tr>
          </thead>
          <tbody>
            {members.map(member => (
              <tr key={member.user_id}>
                <td data-label="Persona">{member.display_name}</td>
                <td data-label="Rol">{roles[member.role]}</td>
                <td data-label="Equipos">
                  {member.role === 'admin' ? 'Todos' : member.teams.join(', ') || 'Sin equipo'}
                </td>
                <td data-label="Acceso">
                  {member.role === 'admin' ? (
                    'Titular'
                  ) : (
                    <div className="action-icons">
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => startEdit(member)}
                      >
                        Editar {member.display_name}
                      </button>
                      <button
                        className="secondary red"
                        disabled={busy}
                        onClick={() => remove(member)}
                      >
                        Retirar acceso a {member.display_name}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
