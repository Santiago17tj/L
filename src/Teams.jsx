import React, { useState } from 'react';

export default function Teams({ teams, people, members, admin, onSave, onDelete, onView }) {
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await onSave({ name: name.trim(), description: description.trim() }, editing);
      setEditing(null);
      setName('');
      setDescription('');
      setMessage('Equipo guardado');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(t) {
    if (
      !window.confirm(
        `¿Eliminar el equipo ${t.name}? Solo se puede borrar si no tiene personas ni actividades.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await onDelete(t);
      setMessage('Equipo eliminado');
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
          <h1>Equipos de trabajo</h1>
          <p>Personas y miembros con acceso a cada equipo.</p>
        </div>
      </div>

      {admin && (
        <section className="panel settings-panel">
          <h2>{editing ? 'Editar equipo' : 'Crear equipo'}</h2>
          <form className="operation-form" onSubmit={submit}>
            <label>
              Nombre del equipo
              <input
                required
                minLength={3}
                maxLength={80}
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </label>
            <label>
              Descripción
              <textarea
                maxLength={500}
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </label>
            <div>
              <button className="primary" disabled={busy}>
                Guardar equipo
              </button>{' '}
              {editing && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setEditing(null);
                    setName('');
                    setDescription('');
                  }}
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
          <p role="status">{message}</p>
        </section>
      )}

      <div className="team-grid">
        {teams.map(t => (
          <section className="panel team-card" key={t.id}>
            <h2>{t.name}</h2>
            <p>{t.description || 'Sin descripción'}</p>
            <p>
              {people.filter(p => p.team === t.name).length} personas ·{' '}
              {
                members.filter(m => m.active && (m.role === 'admin' || m.teams.includes(t.name)))
                  .length
              }{' '}
              miembros con acceso
            </p>
            <button className="secondary full" onClick={() => onView(t.name)}>
              Ver integrantes
            </button>
            {admin && (
              <div className="share-actions">
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    setEditing(t);
                    setName(t.name);
                    setDescription(t.description);
                  }}
                >
                  Editar {t.name}
                </button>
                <button className="secondary red" disabled={busy} onClick={() => remove(t)}>
                  Eliminar {t.name}
                </button>
              </div>
            )}
          </section>
        ))}
      </div>

      {!teams.length && (
        <p className="empty">
          No tienes equipos asignados. Un administrador puede habilitar tu acceso.
        </p>
      )}
    </>
  );
}
