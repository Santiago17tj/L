import React, { useEffect, useState } from 'react';
import Dialog from './Dialog';
import { listConsentHistory } from '../services/backend';
import { barriosForComuna } from '../data/colombia';
import { ageGroup } from '../ageStats';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

const formatDateShort = value => {
  if (!value) return 'Sin fecha';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Bogota',
  });
};

export function PersonModal({
  busy,
  initial,
  onClose,
  onSave,
  teams,
  zones,
  spaceId = null,
  canQueryConsent = false,
  onRevokeConsent = null,
}) {
  const [data, setData] = useState(
    initial
      ? {
          ...initial,
          email: initial.email || '',
          neighborhood: initial.neighborhood || '',
          age: initial.age ?? '',
          participation: initial.participation || 'Por confirmar',
          consent_at:
            (initial.consent_at
              ? new Date(initial.consent_at).toLocaleDateString('en-CA', {
                  timeZone: 'America/Bogota',
                })
              : initial.created) || today(),
        }
      : {
          name: '',
          phone: '',
          email: '',
          age: '',
          zone: zones[0] || '',
          neighborhood: '',
          team: teams[0] || '',
          status: 'Activo',
          participation: 'Por confirmar',
          consent: false,
          consent_at: today(),
          consent_purpose: 'Gestión administrativa de contactos y coordinación operativa',
        }
  );
  const [error, setError] = useState('');
  const [consentHistory, setConsentHistory] = useState([]);
  const [loadingConsent, setLoadingConsent] = useState(false);

  useEffect(() => {
    if (!initial?.id || !canQueryConsent) return;
    let active = true;
    setLoadingConsent(true);
    listConsentHistory(initial.id, spaceId)
      .then(rows => {
        if (active) setConsentHistory(rows);
      })
      .finally(() => {
        if (active) setLoadingConsent(false);
      });
    return () => {
      active = false;
    };
  }, [initial?.id, spaceId, canQueryConsent]);

  const field = (k, v) => setData(d => ({ ...d, [k]: v }));
  const wasRevoked = Boolean(initial && (initial.consent === false || initial.consent_revoked_at));
  const barrioSuggestions = barriosForComuna(data.zone);
  const ageGroupLabel = data.age !== '' && data.age != null ? ageGroup(Number(data.age)) : '';

  function submit(e) {
    e.preventDefault();
    if (data.name.trim().length < 3) {
      setError('El nombre necesita al menos tres caracteres.');
      return;
    }
    const digits = data.phone.replace(/[^0-9]/g, '');
    if (!/^[+0-9() .-]{7,35}$/.test(data.phone.trim()) || digits.length < 7 || digits.length > 15) {
      setError('Revisa el teléfono: debe contener entre 7 y 15 dígitos.');
      return;
    }
    const cleanEmail = (data.email || '').trim().toLowerCase();
    if (cleanEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254)) {
      setError('Revisa el formato del correo electrónico o déjalo vacío.');
      return;
    }
    const rawAge = data.age === '' || data.age == null ? '' : String(data.age).trim();
    let parsedAge = null;
    if (rawAge !== '') {
      parsedAge = Number(rawAge);
      if (!Number.isInteger(parsedAge) || parsedAge < 14 || parsedAge > 120) {
        setError('La edad debe ser un número entero entre 14 y 120 años.');
        return;
      }
    }
    onSave({
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: cleanEmail,
      age: parsedAge,
      zone: data.zone,
      neighborhood: (data.neighborhood || '').trim(),
      team: data.team,
      status: data.status,
      participation: data.participation || 'Por confirmar',
      consent: Boolean(data.consent),
      consent_at: new Date(data.consent_at + 'T12:00:00Z').toISOString(),
      consent_purpose: data.consent_purpose.trim(),
      consent_revoked_at: data.consent ? null : initial?.consent_revoked_at || new Date().toISOString(),
    });
  }

  return (
    <Dialog title={initial ? 'Editar persona' : 'Nueva persona'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <label>
            Nombre completo
            <input
              required
              minLength={3}
              maxLength={100}
              value={data.name}
              onChange={e => field('name', e.target.value)}
            />
          </label>
          <div className="fields-2">
            <label>
              Teléfono
              <input
                required
                type="tel"
                minLength={7}
                maxLength={35}
                value={data.phone}
                onChange={e => field('phone', e.target.value)}
              />
            </label>
            <label>
              Correo electrónico
              <input
                type="email"
                maxLength={254}
                placeholder="Opcional si tiene teléfono"
                value={data.email}
                onChange={e => field('email', e.target.value)}
              />
            </label>
            <label>
              Edad
              <input
                type="number"
                aria-label="Edad"
                min={14}
                max={120}
                step={1}
                placeholder="Opcional (ej. 32)"
                value={data.age}
                onChange={e => field('age', e.target.value)}
              />
              {ageGroupLabel && ageGroupLabel !== 'Sin edad' && (
                <small className="muted">Grupo: {ageGroupLabel}</small>
              )}
            </label>
            <label>
              Comuna / Zona
              <select
                required
                aria-label="Comuna / Zona"
                value={data.zone}
                onChange={e => field('zone', e.target.value)}
              >
                {zones.map(z => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            <label>
              Barrio / Vereda
              <input
                type="text"
                maxLength={100}
                list="nexo-barrios-list"
                placeholder="Elige o escribe el barrio"
                value={data.neighborhood}
                onChange={e => field('neighborhood', e.target.value)}
              />
              <datalist id="nexo-barrios-list">
                {barrioSuggestions.map(b => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </label>
            <label>
              Equipo
              <select required value={data.team} onChange={e => field('team', e.target.value)}>
                {teams.map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="fields-2">
            <label>
              Estado
              <select value={data.status} onChange={e => field('status', e.target.value)}>
                {['Activo', 'Pendiente', 'Inactivo'].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Confirmación de participación
              <select
                value={data.participation}
                onChange={e => field('participation', e.target.value)}
              >
                {['Por confirmar', 'Sí', 'Tal vez', 'No'].map(x => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Fecha de autorización
            <input
              type="date"
              required
              max={today()}
              value={data.consent_at}
              onChange={e => field('consent_at', e.target.value)}
            />
          </label>
          <label>
            Finalidad autorizada
            <textarea
              required
              minLength={5}
              maxLength={500}
              value={data.consent_purpose}
              onChange={e => field('consent_purpose', e.target.value)}
            />
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              required
              checked={Boolean(data.consent)}
              onChange={e => field('consent', e.target.checked)}
            />
            Confirmo que la persona autorizó el registro para esta finalidad y conservo el soporte
            correspondiente.
          </label>

          {initial?.id && (
            <div className="consent-box">
              <strong>Constancia de consentimiento</strong>
              {wasRevoked && (
                <p className="summary-alert">
                  Consentimiento revocado el {formatDateShort(initial.consent_revoked_at)}. Marca la
                  casilla de confirmación y guarda solo si obtuviste una nueva autorización.
                </p>
              )}
              {loadingConsent && <p>Consultando historial de autorizaciones…</p>}
              {!loadingConsent && canQueryConsent && consentHistory.length > 0 && (
                <ul className="consent-list">
                  {consentHistory.map(item => (
                    <li key={item.id}>
                      <span>
                        {formatDateShort(item.consent_at)} (registrado{' '}
                        {formatDateShort(item.recorded_at)})
                      </span>
                      <small>{item.purpose}</small>
                    </li>
                  ))}
                </ul>
              )}
              {!loadingConsent && (!canQueryConsent || consentHistory.length === 0) && (
                <p>
                  Registro del {formatDateShort(initial.created)} · Autorización del{' '}
                  {formatDateShort(initial.consent_at || initial.created)}:{' '}
                  {initial.consent_purpose || 'Sin finalidad especificada'}
                </p>
              )}
              {onRevokeConsent && initial.consent !== false && !initial.consent_revoked_at && (
                <div>
                  <button
                    type="button"
                    className="secondary red"
                    disabled={busy}
                    onClick={() => onRevokeConsent(initial)}
                  >
                    Revocar consentimiento
                  </button>
                </div>
              )}
            </div>
          )}

          <p role="alert">{error}</p>
        </div>
        <div className="modal-actions">
          <button className="secondary" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary" disabled={busy || !data.consent || !teams.length}>
            Guardar registro
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function TaskModal({
  busy,
  initial,
  onClose,
  onSave,
  teams,
  zones = [],
  members,
  canVerify = false,
}) {
  const [data, setData] = useState(
    initial
      ? {
          ...initial,
          category: initial.category || '',
          assignee_id: initial.assignee_id || '',
          zone: initial.zone || '',
          notes: initial.notes || '',
        }
      : {
          name: '',
          category: '',
          team: teams[0] || '',
          zone: '',
          due: today(),
          status: 'Pendiente',
          priority: 'Media',
          assignee_id: '',
          notes: '',
        }
  );
  const [error, setError] = useState('');

  const field = (k, v) => setData(d => ({ ...d, [k]: v }));
  const eligible = members.filter(
    m => m.active && (m.role === 'admin' || m.teams?.includes(data.team))
  );

  function submit(e) {
    e.preventDefault();
    if (data.name.trim().length < 3) {
      setError('Escribe al menos tres caracteres.');
      return;
    }
    onSave({
      name: data.name.trim(),
      category: (data.category || '').trim(),
      team: data.team,
      zone: data.zone || null,
      due: data.due,
      status: data.status,
      priority: data.priority,
      assignee_id: data.assignee_id || null,
      notes: (data.notes || '').trim(),
    });
  }

  return (
    <Dialog title={initial ? 'Editar actividad' : 'Nueva actividad'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <label>
            Nombre de actividad
            <input
              required
              minLength={3}
              maxLength={120}
              value={data.name}
              onChange={e => field('name', e.target.value)}
            />
          </label>
          <div className="fields-2">
            <label>
              Categoría (opcional)
              <input
                type="text"
                maxLength={80}
                placeholder="Escribe la categoría a mano..."
                value={data.category}
                onChange={e => field('category', e.target.value)}
              />
            </label>
            <label>
              Equipo responsable
              <select
                required
                value={data.team}
                onChange={e => setData(d => ({ ...d, team: e.target.value, assignee_id: '' }))}
              >
                {teams.map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Responsable
              <select
                value={data.assignee_id}
                onChange={e => field('assignee_id', e.target.value)}
              >
                <option value="">Sin asignar</option>
                {eligible.map(m => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Prioridad
              <select value={data.priority} onChange={e => field('priority', e.target.value)}>
                {['Baja', 'Media', 'Alta', 'Urgente'].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Comuna / Zona (opcional)
              <select value={data.zone} onChange={e => field('zone', e.target.value)}>
                <option value="">Sin comuna específica</option>
                {zones.map(z => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fecha
              <input
                required
                type="date"
                value={data.due}
                onChange={e => field('due', e.target.value)}
              />
            </label>
          </div>
          <label>
            Estado
            <select value={data.status} onChange={e => field('status', e.target.value)}>
              {['Pendiente', 'En progreso', 'Completada', 'Verificada'].map(x => (
                <option
                  key={x}
                  value={x}
                  disabled={x === 'Verificada' && !canVerify && initial?.status !== 'Verificada'}
                >
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            Notas u observaciones
            <textarea
              maxLength={1000}
              placeholder="Instrucciones, lugar de encuentro o seguimiento..."
              value={data.notes}
              onChange={e => field('notes', e.target.value)}
            />
          </label>
          <p role="alert">{error}</p>
        </div>
        <div className="modal-actions">
          <button className="secondary" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary" disabled={busy || !teams.length}>
            Guardar actividad
          </button>
        </div>
      </form>
    </Dialog>
  );
}
