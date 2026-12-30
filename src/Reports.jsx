import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import ReportTools from './ReportTools';
import { summarizeAges } from './ageStats';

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
  const byParticipation = ['Sí', 'Tal vez', 'No', 'Por confirmar'].map(name => ({
    name,
    value: selectedPeople.filter(person => (person.participation || 'Por confirmar') === name)
      .length,
  }));
  const ageStats = summarizeAges(selectedPeople);
  const pieData = ageStats.groups.filter(g => g.value > 0);

  const exportPeople = () => {
    const rows = selectedPeople.map(person => ({
      ...person,
      age_value: person.age ?? '',
      neighborhood_value: person.neighborhood || '',
      participation_value: person.participation || 'Por confirmar',
      consent_date: (person.consent_at || person.created || '').slice(0, 10),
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
      category_label: task.category || '',
      assignee_name: members.find(m => m.user_id === task.assignee_id)?.display_name || 'Sin asignar',
      priority_label: task.priority || 'Media',
      zone_label: task.zone || '',
      notes_text: task.notes || '',
    }));
    downloadCSV(
      rows,
      [
        ['Actividad', 'name'],
        ['Categoría', 'category_label'],
        ['Equipo', 'team'],
        ['Comuna / Zona', 'zone_label'],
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
          <p>Consulta el avance, la moda por edad y descarga los registros que necesitas.</p>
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
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Distribución por edad (Moda)</h2>
                  <p>Jóvenes (18–28), Adultos (29–59) y Adultos mayores (60+)</p>
                </div>
              </div>
              {ageStats.totalWithAge > 0 ? (
                <>
                  <div className="age-mode-box">
                    <div>
                      <small>Moda (grupo predominante)</small>
                      <strong>
                        {ageStats.modalGroup.name} · {ageStats.modalGroup.value} (
                        {ageStats.modalGroup.pct}%)
                      </strong>
                    </div>
                    <div>
                      <small>Edad más frecuente</small>
                      <strong>
                        {ageStats.modalAge.age} años ({ageStats.modalAge.count} reg.)
                      </strong>
                    </div>
                    <div>
                      <small>Promedio</small>
                      <strong>{ageStats.averageAge} años</strong>
                    </div>
                  </div>
                  <div className="report-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={86}
                          paddingAngle={2}
                          isAnimationActive={false}
                        >
                          {pieData.map(entry => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val, name) => [`${val} personas`, name]} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  {ageStats.missingAge > 0 && (
                    <p className="muted" style={{ padding: '0 20px 18px', fontSize: 12, margin: 0 }}>
                      {ageStats.missingAge} registros sin edad registrada.
                    </p>
                  )}
                </>
              ) : (
                <p className="empty">No hay registros con edad cargada para este alcance.</p>
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Confirmación de participación</h2>
                  <p>Clasificación voluntaria: Sí, Tal vez, No o Por confirmar</p>
                </div>
              </div>
              <div className="report-chart">
                {selectedPeople.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byParticipation}>
                      <XAxis dataKey="name" interval={0} tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} width={36} />
                      <Tooltip />
                      <Bar
                        isAnimationActive={false}
                        dataKey="value"
                        name="Personas"
                        fill="#28634e"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="empty">No hay registros para este alcance.</p>
                )}
              </div>
            </section>
          </div>

          <div className="dashboard-grid">
            {[
              [byZone, 'Registros por comuna / zona'],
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
