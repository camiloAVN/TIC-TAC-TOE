import { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import {
  getCompanies, createCompany, updateCompany, deleteCompany, getCompanyPlayers,
} from '../utils/api';
import { useLiDARCalibration } from '../hooks/useLiDARCalibration';
import { GlowButton } from './GlowButton';
import styles from './Settings.module.css';

// ── Descarga los registros de una empresa como CSV que Excel abre correctamente ──
function downloadCSV(players, companyName) {
  const headers = ['#', 'Nombre', 'Edad', 'Correo', 'Símbolo', 'Fecha de registro'];
  const rows = players.map((p, i) => [
    i + 1,
    p.name,
    p.age,
    p.email,
    p.symbol,
    new Date(p.created_at).toLocaleString('es-CO'),
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');

  // BOM UTF-8 para que Excel muestre correctamente tildes y ñ
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${companyName.replace(/[^a-z0-9]/gi, '_')}_registros.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('es-CO', { dateStyle: 'medium' });
}

// ── Vista: lista de empresas ──────────────────────────────────────────────────
function CompaniesView({ companies, loading, activeCompany, onAdd, onEdit, onDelete, onStart, onViewRecords, onStopSession }) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const inputRef = useRef(null);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await onAdd(newName.trim());
    setNewName('');
  };

  const handleStartEdit = (company) => {
    setEditingId(company.id);
    setEditName(company.name);
  };

  const handleSaveEdit = async (id) => {
    if (!editName.trim()) return;
    await onEdit(id, editName.trim());
    setEditingId(null);
  };

  return (
    <>
      {/* Empresa activa */}
      {activeCompany && (
        <div className={styles.activeBanner}>
          <div className={styles.activeBannerText}>
            <span className={styles.activeDot} />
            Sesión activa: <strong>{activeCompany.name}</strong>
          </div>
          <button className={`${styles.iconBtn} ${styles.del}`} onClick={onStopSession}>
            Detener sesión
          </button>
        </div>
      )}

      {/* Formulario nueva empresa */}
      <div className={styles.addForm}>
        <input
          ref={inputRef}
          type="text"
          placeholder="Nombre de la empresa / evento..."
          value={newName}
          onChange={e => setNewName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
          maxLength={80}
        />
        <GlowButton size="small" onClick={handleAdd} disabled={!newName.trim()}>
          + Agregar
        </GlowButton>
      </div>

      {/* Lista */}
      <div className={styles.companiesList}>
        {loading && <div className={styles.loading}>Cargando empresas...</div>}

        {!loading && companies.length === 0 && (
          <div className={styles.empty}>
            No hay empresas registradas. Agrega una arriba para comenzar.
          </div>
        )}

        {companies.map(company => {
          const isActive = activeCompany?.id === company.id;
          const isEditing = editingId === company.id;

          return (
            <div key={company.id} className={`${styles.companyCard} ${isActive ? styles.isActive : ''}`}>
              <div className={styles.companyInfo}>
                {isEditing ? (
                  <input
                    className={styles.editInput}
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveEdit(company.id); if (e.key === 'Escape') setEditingId(null); }}
                    autoFocus
                  />
                ) : (
                  <div className={styles.companyName}>{company.name}</div>
                )}
                <div className={styles.companyMeta}>
                  {formatDate(company.created_at)} · {company.player_count ?? 0} jugadores registrados
                </div>
              </div>

              <div className={styles.cardActions}>
                {isEditing ? (
                  <>
                    <button className={`${styles.iconBtn} ${styles.save}`} onClick={() => handleSaveEdit(company.id)}>Guardar</button>
                    <button className={`${styles.iconBtn} ${styles.edit}`} onClick={() => setEditingId(null)}>Cancelar</button>
                  </>
                ) : (
                  <>
                    {!isActive && (
                      <button className={`${styles.iconBtn} ${styles.start}`} onClick={() => onStart(company)}>
                        Iniciar
                      </button>
                    )}
                    <button className={`${styles.iconBtn} ${styles.records}`} onClick={() => onViewRecords(company)}>
                      Ver registros
                    </button>
                    <button className={`${styles.iconBtn} ${styles.edit}`} onClick={() => handleStartEdit(company)}>
                      Editar
                    </button>
                    <button className={`${styles.iconBtn} ${styles.del}`} onClick={() => onDelete(company.id, company.name)}>
                      Eliminar
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ── Vista: registros de una empresa ──────────────────────────────────────────
function RecordsView({ company, onBack }) {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCompanyPlayers(company.id).then(data => {
      setPlayers(data || []);
      setLoading(false);
    });
  }, [company.id]);

  return (
    <>
      <div className={styles.recordsHeader}>
        <div>
          <div className={styles.recordsTitle}>{company.name}</div>
        </div>
        <div className={styles.recordsActions}>
          <GlowButton
            size="small"
            onClick={() => downloadCSV(players, company.name)}
            disabled={players.length === 0}
          >
            Descargar Excel
          </GlowButton>
          <GlowButton size="small" variant="magenta" onClick={onBack}>
            ← Volver
          </GlowButton>
        </div>
      </div>

      {!loading && (
        <div className={styles.count}>
          {players.length} registro{players.length !== 1 ? 's' : ''} encontrado{players.length !== 1 ? 's' : ''}
        </div>
      )}

      {loading && <div className={styles.loading}>Cargando registros...</div>}

      {!loading && players.length === 0 && (
        <div className={styles.empty}>
          Esta empresa aún no tiene jugadores registrados. Inicia una sesión y juega.
        </div>
      )}

      {!loading && players.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>#</th>
              <th>Nombre</th>
              <th>Edad</th>
              <th>Correo</th>
              <th>Símbolo</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p, i) => (
              <tr key={p.id}>
                <td className={styles.numCell}>{i + 1}</td>
                <td>{p.name}</td>
                <td>{p.age}</td>
                <td>{p.email}</td>
                <td className={`${styles.symbolCell} ${p.symbol === 'X' ? styles.x : styles.o}`}>
                  {p.symbol}
                </td>
                <td>{formatDate(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

// ── Vista: calibración LiDAR ─────────────────────────────────────────────────
const CALIB_FIELDS = [
  { key: 'lim_izq',           label: 'Límite izquierdo',  unit: '°', min: 90,   max: 180, step: 0.5  },
  { key: 'lim_der',           label: 'Límite derecho',    unit: '°', min: 180,  max: 270, step: 0.5  },
  { key: 'dist_min',          label: 'Distancia mínima',  unit: 'm', min: 0,    max: 1,   step: 0.01 },
  { key: 'dist_max',          label: 'Distancia máxima',  unit: 'm', min: 0.5,  max: 3,   step: 0.01 },
  { key: 'f_corte1',          label: 'Corte fila 1→2',   unit: '',  min: 0,    max: 1,   step: 0.01 },
  { key: 'f_corte2',          label: 'Corte fila 2→3',   unit: '',  min: 0,    max: 1,   step: 0.01 },
  { key: 'umbral_diferencia', label: 'Umbral diferencia', unit: 'm', min: 0.01, max: 0.3, step: 0.01 },
  { key: 'min_puntos',        label: 'Puntos mínimos',    unit: '',  min: 1,    max: 30,  step: 1    },
  { key: 'cooldown_seg',      label: 'Cooldown',          unit: 's', min: 0.5,  max: 5,   step: 0.1  },
  { key: 'background_frames', label: 'Frames de fondo',   unit: '',  min: 10,   max: 200, step: 1    },
];

function LidarView() {
  const {
    connected, config,
    bgReady, bgProgress,
    lastCell,
    calibMode, toggleCalibMode,
    saveConfig, resetBg,
  } = useLiDARCalibration();

  const [localCfg, setLocalCfg] = useState({});
  const [wsHost, setWsHost] = useState(() => localStorage.getItem('triqui_ws_host') || 'localhost');
  const [wsPort, setWsPort] = useState(() => localStorage.getItem('triqui_ws_port') || '8765');

  useEffect(() => {
    if (config) setLocalCfg(config);
  }, [config]);

  const handleField = (key, value) => {
    setLocalCfg(prev => ({ ...prev, [key]: parseFloat(value) }));
  };

  const handleSave = () => {
    localStorage.setItem('triqui_ws_host', wsHost.trim());
    localStorage.setItem('triqui_ws_port', wsPort.trim());
    saveConfig(localCfg);
  };

  return (
    <div className={styles.lidarLayout}>
      {/* Panel izquierdo: estado + parámetros */}
      <div className={styles.lidarPanel}>

        {/* Estado */}
        <div className={styles.lidarSection}>
          <div className={styles.lidarSectionTitle}>Estado</div>
          <div className={styles.lidarStatus}>
            <span className={`${styles.lidarDot} ${connected ? styles.on : ''}`} />
            {connected ? 'LiDAR conectado' : 'LiDAR desconectado'}
            {connected && calibMode && (
              <span className={styles.calibModeOn}>CALIBRACIÓN ACTIVA</span>
            )}
          </div>
          {connected && (
            <>
              <div className={styles.bgBar}>
                <div className={styles.bgBarFill} style={{ width: `${bgProgress}%` }} />
              </div>
              <div className={`${styles.bgStatus} ${bgReady ? styles.ready : styles.building}`}>
                {bgReady ? '✓ Fondo listo' : `Construyendo fondo… ${bgProgress}%`}
              </div>
            </>
          )}
        </div>

        {/* Conexión WebSocket */}
        <div className={styles.lidarSection}>
          <div className={styles.lidarSectionTitle}>Conexión WebSocket</div>
          <div className={styles.fieldRow}>
            <span className={styles.fieldLabel}>Host</span>
            <input
              className={styles.hostInput}
              value={wsHost}
              onChange={e => setWsHost(e.target.value)}
              placeholder="localhost"
            />
          </div>
          <div className={styles.fieldRow}>
            <span className={styles.fieldLabel}>Puerto</span>
            <input
              className={styles.fieldInput}
              type="number"
              value={wsPort}
              onChange={e => setWsPort(e.target.value)}
              placeholder="8765"
            />
            <span className={styles.fieldUnit} />
          </div>
        </div>

        {/* Parámetros */}
        <div className={styles.lidarSection}>
          <div className={styles.lidarSectionTitle}>Parámetros de calibración</div>
          {CALIB_FIELDS.map(({ key, label, unit, min, max, step }) => (
            <div key={key} className={styles.fieldRow}>
              <span className={styles.fieldLabel}>{label}</span>
              <input
                className={styles.fieldInput}
                type="number"
                min={min}
                max={max}
                step={step}
                value={localCfg[key] ?? ''}
                onChange={e => handleField(key, e.target.value)}
                disabled={!config}
              />
              <span className={styles.fieldUnit}>{unit}</span>
            </div>
          ))}
        </div>

        {/* Acciones */}
        <div className={styles.calibActions}>
          <GlowButton size="small" onClick={handleSave} disabled={!connected}>
            Guardar config
          </GlowButton>
          <GlowButton size="small" variant="magenta" onClick={resetBg} disabled={!connected || bgReady}>
            Resetear fondo
          </GlowButton>
          <GlowButton
            size="small"
            variant={calibMode ? 'magenta' : undefined}
            onClick={() => toggleCalibMode(!calibMode)}
            disabled={!connected}
          >
            {calibMode ? 'Detener calibración' : 'Iniciar calibración'}
          </GlowButton>
        </div>
      </div>

      {/* Grid de previsualización 3×3 */}
      <div className={styles.previewGrid}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(idx => (
          <div
            key={idx}
            className={`${styles.previewCell} ${lastCell === idx ? styles.hit : ''}`}
          >
            <span className={styles.cellNum}>{idx + 1}</span>
            <span className={styles.cellIdx}>cel {idx}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
export function Settings() {
  const { goToMenu, backendOnline, activeCompany, startCompanySession, endCompanySession } = useGame();
  const [companies, setCompanies] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [view, setView] = useState('companies'); // 'companies' | 'records' | 'lidar'
  const [selectedCompany, setSelectedCompany] = useState(null);

  useEffect(() => {
    if (backendOnline) {
      getCompanies().then(data => {
        setCompanies(data || []);
        setLoadingList(false);
      });
    } else {
      setLoadingList(false);
    }
  }, [backendOnline]);

  const refreshList = async () => {
    const data = await getCompanies();
    setCompanies(data || []);
  };

  const handleAdd = async (name) => {
    const created = await createCompany({ name });
    if (created) await refreshList();
  };

  const handleEdit = async (id, name) => {
    await updateCompany(id, { name });
    await refreshList();
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`¿Eliminar "${name}" y todos sus registros?`)) return;
    await deleteCompany(id);
    if (activeCompany?.id === id) endCompanySession();
    await refreshList();
  };

  const handleStart = (company) => {
    startCompanySession(company); // navega al menú automáticamente
  };

  const handleViewRecords = (company) => {
    setSelectedCompany(company);
    setView('records');
  };

  return (
    <div className={styles.screen}>
      <div className={styles.header}>
        <h2 className={styles.title}>
          {view === 'records' ? '← Registros' : view === 'lidar' ? '⚙ Calibración LiDAR' : '⚙ Empresas / Eventos'}
        </h2>
        <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
          {view === 'companies' && (
            <GlowButton size="small" onClick={() => setView('lidar')}>
              Calibración LiDAR
            </GlowButton>
          )}
          <GlowButton
            size="small"
            variant="magenta"
            onClick={view === 'companies' ? goToMenu : () => setView('companies')}
          >
            {view === 'companies' ? 'Volver al Menú' : 'Volver a Empresas'}
          </GlowButton>
        </div>
      </div>

      {!backendOnline && (
        <div className={styles.empty} style={{ width: '100%', maxWidth: 860 }}>
          Backend offline — gestión de empresas no disponible sin base de datos.
        </div>
      )}

      {backendOnline && view === 'companies' && (
        <CompaniesView
          companies={companies}
          loading={loadingList}
          activeCompany={activeCompany}
          onAdd={handleAdd}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onStart={handleStart}
          onViewRecords={handleViewRecords}
          onStopSession={endCompanySession}
        />
      )}

      {backendOnline && view === 'records' && selectedCompany && (
        <RecordsView
          company={selectedCompany}
          onBack={() => setView('companies')}
        />
      )}

      {view === 'lidar' && <LidarView />}
    </div>
  );
}
