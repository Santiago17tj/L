import React, { useState, useEffect } from 'react';
import { backend } from './services/backend';

export default function Backups({ spaceId = null, onRestore }) {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = spaceId
      ? await backend.rpc('nexo_cloud_backup_list', { p_space: spaceId })
      : await backend.rpc('nexo_backup_list');
    if (error) setMessage('No se pudieron consultar las copias.');
    else setRows(data || []);
  }

  useEffect(() => {
    load();
  }, [spaceId]);

  async function run(action) {
    setBusy(true);
    setMessage('');
    try {
      await action();
      await load();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    const { error } = spaceId
      ? await backend.rpc('nexo_cloud_backup_create', { p_space: spaceId })
      : await backend.rpc('nexo_backup_create');
    if (error) throw Error('No se pudo crear la copia.');
    setMessage('Copia creada.');
  }

  async function download(id) {
    const { data, error } = spaceId
      ? await backend.rpc('nexo_cloud_backup_download', { p_space: spaceId, p_backup: id })
      : await backend.rpc('nexo_backup_download', { backup_id: id });
    if (error) throw Error('No se pudo descargar.');
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexo-copia-${id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(id) {
    if (
      !window.confirm(
        '¿Restaurar personas y actividades a esta copia? Se guardará una copia del estado actual antes de reemplazarlo.'
      )
    ) {
      return;
    }
    const { error } = spaceId
      ? await backend.rpc('nexo_cloud_backup_restore', { p_space: spaceId, p_backup: id })
      : await backend.rpc('nexo_backup_restore', { backup_id: id });
    if (error) throw Error('No se pudo restaurar.');
    await onRestore();
    setMessage('Datos restaurados.');
  }

  return (
    <section className="panel settings-panel">
      <h2>Copias de datos</h2>
      <p>
        {spaceId
          ? 'Se conservan 30 días en esta base. Descarga una copia y guárdala fuera de Supabase: las copias internas no protegen si se pierde el proyecto completo.'
          : 'Copia diaria a las 02:00 de Colombia. Se conservan 30 días en esta misma base. Descarga una copia y guárdala fuera de Supabase: las copias internas no protegen si se pierde el proyecto completo.'}
      </p>
      <p>
        Incluyen personas, actividades y referencia de equipos y zonas. Restaurar recupera los
        registros y recrea las referencias que falten, sin cambiar permisos ni reemplazar equipos o
        zonas existentes. Las cuentas, accesos e historial se administran por separado.
      </p>
      <button className="secondary" disabled={busy} onClick={() => run(create)}>
        Crear copia ahora
      </button>
      <p role="status">{message}</p>
      {rows.map(r => (
        <div className="setting-row" key={r.id}>
          <span>{new Date(r.created_at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</span>
          <div className="share-actions">
            <button disabled={busy} onClick={() => run(() => download(r.id))}>
              Descargar
            </button>
            <button disabled={busy} onClick={() => run(() => restore(r.id))}>
              Restaurar
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
