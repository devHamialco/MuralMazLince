import React, { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import {
  FiBarChart2,
  FiTrendingUp,
  FiHeart,
  FiStar,
  FiFolder,
} from 'react-icons/fi';
import EmptyState from './EmptyState';

const WINDOW_OPTIONS = [
  { label: '7 días', value: 7 },
  { label: '14 días', value: 14 },
  { label: '30 días', value: 30 },
];

const formatShortDate = (isoDate) => {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
};

/**
 * AnalyticsPanel — Visualización interactiva SVG de métricas del emprendedor.
 *
 * Incluye tres gráficas sin dependencias pesadas externas (tema oscuro OLED):
 * 1. Evolución diaria (Área + Línea doble): Me gusta y Calificaciones en 7/14/30 días.
 * 2. Comparativa de impacto por proyecto: Barras horizontales proporcionales + rating.
 * 3. Distribución de calificaciones (1★, 2★ y 3★): Porcentaje y volumen de reseñas válidas.
 */
export default function AnalyticsPanel({
  analytics = null,
  loading = false,
  windowDays = 14,
  onWindowChange = null,
  onCreateProject = null,
}) {
  const [selectedPointIndex, setSelectedPointIndex] = useState(null);

  const timeline = useMemo(() => analytics?.timeline || [], [analytics]);
  const projectsBreakdown = useMemo(() => analytics?.projects_breakdown || [], [analytics]);
  const distribution = useMemo(
    () => analytics?.ratings_distribution || {
      stars_1: 0,
      stars_2: 0,
      stars_3: 0,
      total_ratings: 0,
    },
    [analytics],
  );

  // Totales de la ventana seleccionada
  const periodTotals = useMemo(() => timeline.reduce(
    (acc, item) => ({
      likes: acc.likes + (Number(item.likes) || 0),
      ratings: acc.ratings + (Number(item.ratings_count) || 0),
    }),
    { likes: 0, ratings: 0 },
  ), [timeline]);

  // Geometría SVG para gráfica de línea/área
  const chartGeometry = useMemo(() => {
    const width = 600;
    const height = 210;
    const padLeft = 34;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 34;
    const innerWidth = width - padLeft - padRight;
    const innerHeight = height - padTop - padBottom;

    const maxVal = Math.max(
      4,
      ...timeline.map((d) => Math.max(Number(d.likes) || 0, Number(d.ratings_count) || 0)),
    );
    // Redondear techo a número par para líneas guía limpias
    const ceiling = maxVal % 2 === 0 ? maxVal : maxVal + 1;

    const count = timeline.length;
    const getX = (idx) => {
      if (count <= 1) return padLeft + innerWidth / 2;
      return padLeft + (idx / (count - 1)) * innerWidth;
    };
    const getY = (val) => padTop + innerHeight - ((Number(val) || 0) / ceiling) * innerHeight;

    const points = timeline.map((item, idx) => ({
      ...item,
      x: Number(getX(idx).toFixed(2)),
      yLikes: Number(getY(item.likes).toFixed(2)),
      yRatings: Number(getY(item.ratings_count).toFixed(2)),
    }));

    const likesPolyline = points.map((p) => `${p.x},${p.yLikes}`).join(' ');
    const ratingsPolyline = points.map((p) => `${p.x},${p.yRatings}`).join(' ');

    const baselineY = padTop + innerHeight;
    const likesArea = points.length > 0
      ? `M ${points[0].x},${baselineY} `
        + `${points.map((p) => `L ${p.x},${p.yLikes}`).join(' ')} `
        + `L ${points[points.length - 1].x},${baselineY} Z`
      : '';

    const gridTicks = [0, Math.round(ceiling / 2), ceiling];

    return {
      width,
      height,
      padLeft,
      padRight,
      baselineY,
      ceiling,
      getY,
      points,
      likesPolyline,
      ratingsPolyline,
      likesArea,
      gridTicks,
    };
  }, [timeline]);

  const maxProjectLikes = useMemo(
    () => Math.max(1, ...projectsBreakdown.map((p) => Number(p.likes_count) || 0)),
    [projectsBreakdown],
  );

  const activePoint = selectedPointIndex !== null && chartGeometry.points[selectedPointIndex]
    ? chartGeometry.points[selectedPointIndex]
    : chartGeometry.points[chartGeometry.points.length - 1] || null;

  if (loading && !analytics) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status" style={{ color: 'var(--primary)' }}>
          <span className="visually-hidden">Cargando analíticas…</span>
        </div>
      </div>
    );
  }

  if (projectsBreakdown.length === 0 && timeline.length === 0) {
    return (
      <EmptyState
        icon={FiBarChart2}
        title="Aún no hay datos para graficar"
        subtitle="Crea un proyecto y publica anuncios para visualizar la evolución de tus me gusta y calificaciones."
        actionLabel={onCreateProject ? 'Crear proyecto' : undefined}
        onAction={onCreateProject || undefined}
      />
    );
  }

  let labelStep = 1;
  if (timeline.length > 14) {
    labelStep = 5;
  } else if (timeline.length > 7) {
    labelStep = 2;
  }

  const ratingRows = [
    { stars: 3, label: '3 estrellas', count: distribution.stars_3, color: 'var(--status-active)' },
    { stars: 2, label: '2 estrellas', count: distribution.stars_2, color: 'var(--accent)' },
    { stars: 1, label: '1 estrella', count: distribution.stars_1, color: 'var(--primary)' },
  ];

  return (
    <div className="analytics-panel-root">
      {/* Encabezado y selector de ventana temporal */}
      <div className="analytics-header-row">
        <div>
          <h2 className="section-title" style={{ marginBottom: '2px' }}>
            Analíticas de Rendimiento
          </h2>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Interacciones reales verificadas (excluye toques accidentales &lt; 5 s)
          </span>
        </div>

        <div
          className="analytics-window-group"
          role="group"
          aria-label="Periodo de analíticas"
        >
          {WINDOW_OPTIONS.map((opt) => {
            const isActive = Number(windowDays) === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`analytics-window-btn ${isActive ? 'active' : ''}`}
                aria-pressed={isActive}
                onClick={() => {
                  setSelectedPointIndex(null);
                  onWindowChange?.(opt.value);
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Gráfica de Tendencia Temporal (SVG Área + Línea Doble) */}
      <section className="analytics-card" aria-labelledby="analytics-trend-title">
        <div className="analytics-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FiTrendingUp style={{ color: 'var(--primary)' }} aria-hidden="true" />
            <h3 id="analytics-trend-title" className="analytics-card-title">
              Evolución últimos {windowDays} días
            </h3>
          </div>

          <div className="analytics-legend">
            <span className="analytics-legend-item">
              <span className="analytics-dot" style={{ backgroundColor: 'var(--primary)' }} />
              Me gusta ({periodTotals.likes})
            </span>
            <span className="analytics-legend-item">
              <span className="analytics-dot" style={{ backgroundColor: 'var(--accent)' }} />
              Calificaciones ({periodTotals.ratings})
            </span>
          </div>
        </div>

        {activePoint && (
          <div className="analytics-point-readout" aria-live="polite">
            <strong>{formatShortDate(activePoint.date)}:</strong>
            {' '}
            <span>{activePoint.likes} me gusta</span>
            {' · '}
            <span>{activePoint.ratings_count} calificaciones</span>
          </div>
        )}

        <div className="analytics-svg-wrapper">
          <svg
            viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
            role="img"
            aria-label={`Gráfica de evolución en los últimos ${windowDays} días: ${periodTotals.likes} me gusta y ${periodTotals.ratings} calificaciones`}
            className="analytics-trend-svg"
          >
            <defs>
              <linearGradient id="mmlLikesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D92528" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#D92528" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Líneas guía horizontales */}
            {chartGeometry.gridTicks.map((tick) => {
              const y = chartGeometry.getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={chartGeometry.padLeft}
                    y1={y}
                    x2={chartGeometry.width - chartGeometry.padRight}
                    y2={y}
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeDasharray={tick === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={chartGeometry.padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#9CA3AF"
                    fontSize="11"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Área y línea de Likes */}
            {chartGeometry.likesArea && (
              <path d={chartGeometry.likesArea} fill="url(#mmlLikesAreaGrad)" />
            )}
            {chartGeometry.likesPolyline && (
              <polyline
                fill="none"
                stroke="#D92528"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartGeometry.likesPolyline}
              />
            )}

            {/* Línea de Calificaciones */}
            {chartGeometry.ratingsPolyline && (
              <polyline
                fill="none"
                stroke="#F0C040"
                strokeWidth="2"
                strokeDasharray="5 3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartGeometry.ratingsPolyline}
              />
            )}

            {/* Puntos interactivos y etiquetas en eje X */}
            {chartGeometry.points.map((pt, idx) => {
              const showLabel = idx % labelStep === 0 || idx === chartGeometry.points.length - 1;
              const isSelected = activePoint?.date === pt.date;
              return (
                <g key={pt.date}>
                  {showLabel && (
                    <text
                      x={pt.x}
                      y={chartGeometry.baselineY + 20}
                      textAnchor="middle"
                      fill="#9CA3AF"
                      fontSize="10"
                    >
                      {formatShortDate(pt.date)}
                    </text>
                  )}

                  <circle
                    cx={pt.x}
                    cy={pt.yRatings}
                    r={isSelected ? 4.5 : 3}
                    fill="#F0C040"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.yLikes}
                    r={isSelected ? 5.5 : 3.5}
                    fill="#D92528"
                    stroke="#18181B"
                    strokeWidth="1.5"
                  />

                  {/* Zona táctil invisible por día */}
                  <rect
                    x={pt.x - 12}
                    y={10}
                    width={24}
                    height={chartGeometry.baselineY}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setSelectedPointIndex(idx)}
                    onClick={() => setSelectedPointIndex(idx)}
                  >
                    <title>
                      {`${formatShortDate(pt.date)}: ${pt.likes} me gusta, ${pt.ratings_count} calificaciones`}
                    </title>
                  </rect>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* 2. Comparativa por Proyecto */}
      <section className="analytics-card" aria-labelledby="analytics-projects-title">
        <div className="analytics-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FiFolder style={{ color: 'var(--tertiary)' }} aria-hidden="true" />
            <h3 id="analytics-projects-title" className="analytics-card-title">
              Comparativa por Proyecto
            </h3>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {projectsBreakdown.length} {projectsBreakdown.length === 1 ? 'proyecto' : 'proyectos'}
          </span>
        </div>

        {projectsBreakdown.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
            Aún no tienes proyectos registrados.
          </p>
        ) : (
          <div className="analytics-bars-list" role="list">
            {projectsBreakdown.map((proj) => {
              const likes = Number(proj.likes_count) || 0;
              const widthPct = likes > 0
                ? Math.max(8, Math.round((likes / maxProjectLikes) * 100))
                : 0;
              const rating = Number(proj.avg_rating) || 0;

              return (
                <div key={proj.id} className="analytics-bar-row" role="listitem">
                  <div className="analytics-bar-meta">
                    <span className="analytics-project-name">{proj.name}</span>
                    <span className="analytics-project-stats">
                      <span className="d-inline-flex align-items-center gap-1">
                        <FiHeart size={12} style={{ color: 'var(--primary)' }} aria-hidden="true" />
                        {likes}
                      </span>
                      <span className="d-inline-flex align-items-center gap-1">
                        <FiStar size={12} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                        {rating > 0 ? rating.toFixed(1) : '—'}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {proj.active_announcements_count}/{proj.announcements_count} act.
                      </span>
                    </span>
                  </div>

                  <div className="analytics-bar-track" aria-hidden="true">
                    <div
                      className="analytics-bar-fill"
                      style={{
                        width: `${widthPct}%`,
                        background: proj.status === 'active'
                          ? 'linear-gradient(90deg, var(--primary), #ff5c5f)'
                          : 'var(--text-muted)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Distribución de Calificaciones (1★ a 3★) */}
      <section className="analytics-card" aria-labelledby="analytics-ratings-title">
        <div className="analytics-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FiStar style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <h3 id="analytics-ratings-title" className="analytics-card-title">
              Distribución de Calificaciones
            </h3>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {distribution.total_ratings}{' '}
            {distribution.total_ratings === 1 ? 'valoración' : 'valoraciones'}
          </span>
        </div>

        <div className="analytics-ratings-grid">
          {ratingRows.map((row) => {
            const total = Number(distribution.total_ratings) || 0;
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            return (
              <div key={row.stars} className="analytics-rating-row">
                <span className="analytics-rating-label">{row.label}</span>
                <div className="analytics-bar-track" aria-hidden="true">
                  <div
                    className="analytics-bar-fill"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: row.color,
                    }}
                  />
                </div>
                <span className="analytics-rating-count">
                  {row.count} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

AnalyticsPanel.propTypes = {
  analytics: PropTypes.shape({
    window_days: PropTypes.number,
    timeline: PropTypes.arrayOf(
      PropTypes.shape({
        date: PropTypes.string.isRequired,
        likes: PropTypes.number.isRequired,
        ratings_count: PropTypes.number.isRequired,
      }),
    ),
    projects_breakdown: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
        name: PropTypes.string.isRequired,
        status: PropTypes.string,
        announcements_count: PropTypes.number,
        active_announcements_count: PropTypes.number,
        likes_count: PropTypes.number,
        ratings_count: PropTypes.number,
        avg_rating: PropTypes.number,
      }),
    ),
    ratings_distribution: PropTypes.shape({
      stars_1: PropTypes.number,
      stars_2: PropTypes.number,
      stars_3: PropTypes.number,
      total_ratings: PropTypes.number,
    }),
  }),
  loading: PropTypes.bool,
  windowDays: PropTypes.number,
  onWindowChange: PropTypes.func,
  onCreateProject: PropTypes.func,
};
