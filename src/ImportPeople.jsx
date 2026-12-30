import React, { useState } from 'react';
import { parseCSV, validateImport } from './importValidation';

export default function ImportPeople({ teams, zones, existing, onImport }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  async function read(e) {
    setRows([]);
    setError('');
    setConfirmed(false);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError('El archivo no puede superar 1 MB.');
      return;
    }
    setBusy(true);
    try {
      let matrix;
      if (/\.csv$/i.test(file.name)) {
        matrix = parseCSV(await file.text());
      } else if (/\.xlsx$/i.test(file.name)) {
        const { readSheet: readXlsx } = await import('read-excel-file/browser');
        matrix = await readXlsx(file, { dateFormat: 'yyyy-mm-dd' });
        matrix = matrix.map(row =>
          row.map(v => (v instanceof Date ? v.toISOString().slice(0, 10) : v))
        );
      } else {
        throw Error('Selecciona un archivo .csv o .xlsx.');
      }
      const result = validateImport(matrix, { teams, zones, existing });
      if (!result.length) throw Error('No hay filas para importar.');
      setRows(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await onImport(rows.map(r => r.data));
      setRows([]);
      setConfirmed(false);
      setError('Importación completada.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function template() {
    const csv =
      '\uFEFFNombre;Teléfono;Correo;Edad;Comuna;Barrio;Equipo;Estado;Confirmación;Consentimiento;Fecha consentimiento;Finalidad\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla-nexo.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const valid = rows.length > 0 && rows.every(r => !r.errors.length);

  return (
    <section className="panel settings-panel import-panel">
      <h2>Importar personas</h2>
      <p>
        CSV con coma o punto y coma, o primera hoja de Excel (.xlsx). Hasta 500 filas / 1 MB. Usa
        fecha YYYY-MM-DD y consentimiento “Sí”. No se guarda nada hasta confirmar; si una fila
        falla, el lote completo se cancela.
      </p>
      <button className="secondary" onClick={template}>
        Descargar plantilla CSV
      </button>
      <label>
        Archivo de personas
        <input disabled={busy} type="file" accept=".csv,.xlsx" onChange={read} />
      </label>
      <p role="status">{error || (busy && 'Procesando…')}</p>
      {rows.length > 0 && (
        <>
          <p>
            {rows.length} filas · {rows.filter(r => r.errors.length).length} con errores
          </p>
          <div className="table-scroll import-preview">
            <table>
              <thead>
                <tr>
                  <th>FILA</th>
                  <th>NOMBRE</th>
                  <th>CORREO</th>
                  <th>EQUIPO</th>
                  <th>REVISIÓN</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.line}>
                    <td>{r.line}</td>
                    <td>{r.data.name}</td>
                    <td>{r.data.email}</td>
                    <td>{r.data.team}</td>
                    <td>{r.errors.join('; ') || 'Lista para importar'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="checkline">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={e => setConfirmed(e.target.checked)}
            />
            Revisé el archivo y conservo soporte del consentimiento de estos contactos.
          </label>
          <button disabled={busy || !valid || !confirmed} className="primary" onClick={submit}>
            Importar {rows.length} personas
          </button>
        </>
      )}
    </section>
  );
}
