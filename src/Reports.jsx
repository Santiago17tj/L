import React, { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import ReportTools from './ReportTools';

export default function Reports({ people, tasks, teams, members = [], demo, downloadCSV }) {
  const [team, setTeam] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const invalidRange = Boolean(start && end && start > end);
  const inScope = (row, date) =>
    !invalidRange &&
    (!team || row.team === team) &&
    (!start || date >= start) &&
    (!end || date <= end);

  const selectedPeople = people.filter(person => inScope(person, person.created));
  const selectedTasks = tasks.filter(task => inScope(task, task.due));
  const scope =
    team || start || end
      ? `Equipo: ${team || 'Todos'} · Desde: ${start || 'sin límite'} · Hasta: ${end || 'sin límite'}`
      : '';

  const byZone = [...new Set(selectedPeople.map(person => person.zone))].map(name => ({
    name,
    value: selectedPeople.filter(person => person.zone === name).length,
  }));
  const byStatus = ['Activo', 'Pendiente', 'Inactivo'].map(name => ({
    name,
    value: selectedPeople.filter(person => person.status === name).length,
  }));

  const exportPeople = () => {
    const rows = selectedPeople.map(person => ({
      ...person,
      consent_date: (person.consent_at || person.created || '').slice(0, 10),
    }));
    downloadCSV(
      rows,
      [
        ['Nombre', 'name'],
        ['Teléfono', 'phone'],
        ['Correo', 'email'],
        ['Zona', 'zone'],
        ['Equipo', 'team'],
        ['Estado', 'status'],
        ['Fecha de registro', 'created'],
        ['Fecha consentimiento', 'consent_date'],
        ['Finalidad', 'consent_purpose'],
      ],
      'nexo-reporte-personas.csv'
    );
  };

  const exportTasks = () => {
    const rows = selectedTasks.map(task => ({
      ...task,
      assignee_name: members.find(m => m.user_id === task.assignee_id)?.display_name || 'Sin asignar',
      priority_label: task.priority || 'Media',
      zone_label: task.zone || '',
      notes_text: task.notes || '',
    }));
    downloadCSV(
      rows,
      [
        ['Actividad', 'name'],
        ['Categoría', 'category'],
        ['Equipo', 'team'],
        ['Zona', 'zone_label'],
        ['Responsable', 'assignee_name'],
        ['Fecha', 'due'],
        ['Prioridad', 'priority_label'],
        ['Estado', 'status'],
        ['Notas', 'notes_text'],
      ],
      'nexo-reporte-actividades.csv'
    );
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Reportes</h1>
          <p>Consulta el avance y descarga los registros que necesitas.</p>
        </div>
      </div>

      <section className="panel settings-panel report-filters" aria-label="Filtros de reportes">
        <div className="report-filter-fields">
          <label>
            Equipo del reporte
            <select value={team} onChange={event => setTeam(event.target.value)}>
              <option value="">Todos los equipos</option>
              {teams.map(name => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Desde
            <input type="date" value={start} onChange={event => setStart(event.target.value)} />
          </label>
          <label>
            Hasta
            <input type="date" value={end} onChange={event => setEnd(event.target.value)} />
          </label>
        </div>
        <p>Las fechas filtran personas por día de registro y actividades por fecha prevista.</p>
        <div className="share-actions">
          <button
            className="secondary"
            disabled={!scope}
            onClick={() => {
              setTeam('');
              setStart('');
              setEnd('');
            }}
          >
            Limpiar filtros
          </button>
          <button className="secondary" disabled={!selectedPeople.length} onClick={exportPeople}>
            Personas (CSV)
          </button>
          <button className="secondary" disabled={!selectedTasks.length} onClick={exportTasks}>
            Actividades (CSV)
          </button>
        </div>
        {invalidRange && (
          <p role="alert">La fecha inicial debe ser anterior o igual a la fecha final.</p>
        )}
      </section>

      {!invalidRange && (
        <>
          <ReportTools people={selectedPeople} tasks={selectedTasks} demo={demo} scope={scope} />
          <div className="dashboard-grid">
            {[
              [byZone, 'Registros por zona'],
              [byStatus, 'Por estado'],
            ].map(([data, title]) => (
              <section key={title} className="panel">
                <div className="panel-heading">
                  <h2>{title}</h2>
                </div>
                <div className="report-chart">
                  {selectedPeople.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data}>
                        <XAxis dataKey="name" />
                        <YAxis allowDecimals={false} width={36} />
                        <Tooltip />
                        <Bar
                          isAnimationActive={false}
                          dataKey="value"
                          name="Registros"
                          fill="#169e83"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="empty">No hay registros para este alcance.</p>
                  )}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
