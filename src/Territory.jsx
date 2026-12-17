import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const CITIES = [
  { name: 'Bogotá D.C.', lat: 4.6534, lon: -74.0836 },
  { name: 'Medellín', lat: 6.2442, lon: -75.5812 },
  { name: 'Cali', lat: 3.4516, lon: -76.532 },
  { name: 'Barranquilla', lat: 10.9685, lon: -74.7813 },
  { name: 'Cartagena', lat: 10.391, lon: -75.4794 },
  { name: 'Bucaramanga', lat: 7.1193, lon: -73.1227 },
  { name: 'Cúcuta', lat: 7.8939, lon: -72.5078 },
  { name: 'Pereira', lat: 4.8133, lon: -75.6961 },
  { name: 'Manizales', lat: 5.0689, lon: -75.5174 },
  { name: 'Ibagué', lat: 4.4389, lon: -75.2322 },
  { name: 'Pasto', lat: 1.2136, lon: -77.2811 },
  { name: 'Villavicencio', lat: 4.142, lon: -73.6266 },
  { name: 'Santa Marta', lat: 11.2408, lon: -74.199 },
  { name: 'Montería', lat: 8.7479, lon: -75.8814 },
  { name: 'Neiva', lat: 2.9273, lon: -75.2819 },
];

export default function Territory({ zones, people, tasks = [], admin, onSave, onDeleteZone = null }) {
  const node = useRef(null);
  const map = useRef(null);
  const layers = useRef(null);
  const previewLayer = useRef(null);
  const adminRef = useRef(admin);
  adminRef.current = admin;

  const [selected, setSelected] = useState('');
  const [newName, setNewName] = useState('');
  const [cityRef, setCityRef] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [radius, setRadius] = useState(2000);
  const [previewActive, setPreviewActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    map.current = L.map(node.current, { scrollWheelZoom: false }).fitBounds(
      [
        [-4.3, -82],
        [13.6, -66],
      ],
      { padding: [15, 15] }
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layers.current = L.featureGroup().addTo(map.current);
    previewLayer.current = L.layerGroup().addTo(map.current);

    map.current.on('click', event => {
      if (!adminRef.current) return;
      const clickLat = Number(event.latlng.lat.toFixed(5));
      const clickLon = Number(event.latlng.lng.toFixed(5));
      if (clickLat < -4.3 || clickLat > 13.6 || clickLon < -82 || clickLon > -66) {
        setMessage('Selecciona un punto dentro de Colombia.');
        return;
      }
      setLat(String(clickLat));
      setLon(String(clickLon));
      setCityRef('');
      setPreviewActive(true);
      setMessage('Punto seleccionado en el mapa. Confirma el radio y pulsa Guardar zona.');
    });

    return () => {
      map.current.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!layers.current || !map.current) return;
    layers.current.clearLayers();
    for (const z of zones) {
      if (z.lat == null || z.lon == null) continue;
      const count = people.filter(p => p.zone === z.name).length;
      const openTasks = tasks.filter(t => t.zone === z.name && t.status !== 'Completada').length;
      const content = document.createElement('div');
      content.textContent = `${z.name} · ${z.municipality || 'Zona operativa'} · ${count} registros visibles · ${openTasks} actividades abiertas`;
      L.circle([z.lat, z.lon], {
        radius: z.radius,
        color: '#28634e',
        fillOpacity: 0.18,
      })
        .bindPopup(content)
        .addTo(layers.current);
    }
    if (layers.current.getLayers().length) {
      map.current.fitBounds(layers.current.getBounds(), { padding: [35, 35], maxZoom: 13 });
    }
    map.current.invalidateSize();
  }, [zones, people, tasks]);

  useEffect(() => {
    if (!previewLayer.current) return;
    previewLayer.current.clearLayers();
    if (!previewActive || lat === '' || lon === '') return;
    const latNum = Number(lat);
    const lonNum = Number(lon);
    if (
      Number.isFinite(latNum) &&
      Number.isFinite(lonNum) &&
      latNum >= -4.3 &&
      latNum <= 13.6 &&
      lonNum >= -82 &&
      lonNum <= -66
    ) {
      L.circleMarker([latNum, lonNum], {
        radius: 7,
        color: '#b45309',
        fillColor: '#f59e0b',
        fillOpacity: 0.45,
        interactive: false,
      }).addTo(previewLayer.current);
    }
  }, [previewActive, lat, lon]);

  function choose(name) {
    setSelected(name);
    setCityRef('');
    setPreviewActive(false);
    const z = zones.find(item => item.name === name);
    setMunicipality(z?.municipality || '');
    setLat(z?.lat ?? '');
    setLon(z?.lon ?? '');
    setRadius(z?.radius || 2000);
    if (z?.lat != null && z?.lon != null && map.current) {
      map.current.setView([z.lat, z.lon], 12);
    }
  }

  function applyCity(cityName) {
    setCityRef(cityName);
    const city = CITIES.find(c => c.name === cityName);
    if (!city) return;
    setMunicipality(city.name);
    setLat(String(city.lat));
    setLon(String(city.lon));
    setPreviewActive(true);
    setMessage(`Centro aproximado de ${city.name} cargado. Ajusta el radio o haz clic en el mapa.`);
    if (map.current) {
      map.current.setView([city.lat, city.lon], 12);
    }
  }

  function clearCoordinates() {
    setLat('');
    setLon('');
    setCityRef('');
    setPreviewActive(false);
    if (previewLayer.current) previewLayer.current.clearLayers();
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    if (previewLayer.current) previewLayer.current.clearLayers();
    try {
      await onSave({
        name: selected === '__new' ? newName.trim() : selected,
        municipality: municipality.trim(),
        lat: lat === '' ? null : Number(lat),
        lon: lon === '' ? null : Number(lon),
        radius: Number(radius),
      });
      setPreviewActive(false);
      setMessage('Zona actualizada');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeSelectedZone() {
    if (!selected || selected === '__new' || !onDeleteZone) return;
    if (!window.confirm(`¿Eliminar la zona "${selected}"? Solo se puede borrar si no tiene personas ni actividades.`)) {
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await onDeleteZone(selected);
      setSelected('');
      setMunicipality('');
      setLat('');
      setLon('');
      setMessage('Zona eliminada');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  const totalVisible = people.length;
  const selectedInUse =
    selected && selected !== '__new'
      ? people.some(p => p.zone === selected) || tasks.some(t => t.zone === selected)
      : false;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Territorio</h1>
          <p>
            Colombia · zonas operativas agregadas. Los círculos son áreas aproximadas configuradas
            por la organización, no límites administrativos ni ubicaciones de personas.
          </p>
        </div>
      </div>

      <section className="panel settings-panel">
        <div
          className="territory-map"
          ref={node}
          role="region"
          aria-label="Mapa de zonas operativas de Colombia"
        />
        <p>
          {admin
            ? 'Para ampliar el mapa usa sus botones o haz clic sobre una ubicación para cargar sus coordenadas. Los totales respetan tus permisos de equipo y no se envían contactos al proveedor del mapa.'
            : 'Para ampliar el mapa usa sus botones. Los totales respetan tus permisos de equipo. No se envían contactos al proveedor del mapa.'}
        </p>
        {!zones.some(z => z.lat != null) && (
          <p className="notice">
            Todavía no hay zonas ubicadas. Un administrador debe indicar el municipio y centro
            aproximado de cada zona.
          </p>
        )}
        <div className="table-scroll">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>ZONA</th>
                <th>MUNICIPIO</th>
                <th>REGISTROS VISIBLES</th>
                <th>ACTIVIDADES ABIERTAS</th>
                <th>MAPA</th>
              </tr>
            </thead>
            <tbody>
              {zones.map(z => {
                const count = people.filter(p => p.zone === z.name).length;
                const openTasks = tasks.filter(
                  t => t.zone === z.name && t.status !== 'Completada'
                ).length;
                const pct = totalVisible ? Math.round((count * 100) / totalVisible) : 0;
                return (
                  <tr key={z.name}>
                    <td data-label="Zona">{z.name}</td>
                    <td data-label="Municipio">{z.municipality || 'Por definir'}</td>
                    <td data-label="Registros visibles">
                      {totalVisible ? `${count} (${pct}%)` : '0'}
                    </td>
                    <td data-label="Actividades abiertas">{openTasks}</td>
                    <td data-label="Mapa">{z.lat == null ? 'Sin ubicar' : 'Área aproximada'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {admin && (
        <section className="panel settings-panel">
          <h2>Ubicar zona</h2>
          <p>
            Usa un centro de área pública o zona operativa; nunca un domicilio individual. Puedes
            hacer clic en el mapa, elegir una ciudad de referencia o dejar ambas coordenadas vacías
            para quitar su ubicación.
          </p>
          <form className="operation-form" onSubmit={save}>
            <label>
              Zona
              <select required value={selected} onChange={e => choose(e.target.value)}>
                <option value="">Selecciona una zona</option>
                <option value="__new">Crear zona</option>
                {zones.map(z => (
                  <option key={z.name}>{z.name}</option>
                ))}
              </select>
            </label>
            {selected === '__new' && (
              <label>
                Nombre de la nueva zona
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                />
              </label>
            )}
            <label>
              Ciudad de referencia (opcional)
              <select
                aria-label="Ciudad de referencia opcional"
                value={cityRef}
                onChange={e => applyCity(e.target.value)}
              >
                <option value="">Elegir ciudad de Colombia…</option>
                {CITIES.map(c => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Municipio o ciudad
              <input
                maxLength={100}
                value={municipality}
                onChange={e => setMunicipality(e.target.value)}
              />
            </label>
            <div className="fields-2">
              <label>
                Latitud del área
                <input
                  type="number"
                  min={-4.3}
                  max={13.6}
                  step="any"
                  value={lat}
                  onChange={e => {
                    setLat(e.target.value);
                    setPreviewActive(true);
                  }}
                />
              </label>
              <label>
                Longitud del área
                <input
                  type="number"
                  min={-82}
                  max={-66}
                  step="any"
                  value={lon}
                  onChange={e => {
                    setLon(e.target.value);
                    setPreviewActive(true);
                  }}
                />
              </label>
            </div>
            <label>
              Radio aproximado (metros)
              <input
                required
                type="number"
                min={100}
                max={100000}
                value={radius}
                onChange={e => setRadius(e.target.value)}
              />
            </label>
            <div className="share-actions">
              <button
                className="primary"
                disabled={busy || !selected || (lat === '') !== (lon === '')}
              >
                Guardar zona
              </button>
              {(lat !== '' || lon !== '') && (
                <button type="button" className="secondary" disabled={busy} onClick={clearCoordinates}>
                  Quitar coordenadas
                </button>
              )}
              {selected && selected !== '__new' && onDeleteZone && zones.length > 1 && (
                <button
                  type="button"
                  className="secondary red"
                  disabled={busy || selectedInUse}
                  title={
                    selectedInUse
                      ? 'Reasigna las personas o actividades antes de eliminar esta zona.'
                      : undefined
                  }
                  onClick={removeSelectedZone}
                >
                  Eliminar zona
                </button>
              )}
            </div>
          </form>
          <p role="status">{message}</p>
        </section>
      )}
    </>
  );
}
