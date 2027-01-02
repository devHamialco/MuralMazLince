const db = require('../db');

const ALLOWED_WINDOWS = [7, 14, 30];
const DEFAULT_WINDOW_DAYS = 14;

/**
 * Normaliza la ventana de días solicitada a 7, 14 o 30 días.
 *
 * @param {number|string|undefined} rawDays
 * @returns {7|14|30}
 */
function normalizeAnalyticsWindow(rawDays) {
  const parsed = Number(rawDays);
  if (ALLOWED_WINDOWS.includes(parsed)) {
    return parsed;
  }
  return DEFAULT_WINDOW_DAYS;
}

async function getProjectMetrics(projectId) {
  const [likesResult, ratingResult] = await Promise.all([
    db.query(
      `SELECT COUNT(*)::int AS valid_likes
       FROM likes
       WHERE is_accidental = false
         AND reverted_at IS NULL
         AND announcement_id IN (
           SELECT id FROM announcements WHERE project_id = $1
         )`,
      [projectId],
    ),
    db.query(
      `SELECT COALESCE(AVG(stars)::numeric(3,2), 0) AS avg_rating
       FROM ratings
       WHERE is_accidental = false
         AND reverted_at IS NULL
         AND announcement_id IN (
           SELECT id FROM announcements WHERE project_id = $1
         )`,
      [projectId],
    ),
  ]);

  return {
    valid_likes: Number(likesResult.rows[0]?.valid_likes || 0),
    avg_rating: Number(ratingResult.rows[0]?.avg_rating || 0),
  };
}

/**
 * Obtiene métricas globales y series analíticas del emprendedor excluyendo
 * interacciones accidentales o revertidas (RF-14, RF-24, RN-08).
 *
 * @param {number} userId
 * @param {number|string} [rawDays=14]
 */
async function getEntrepreneurAnalytics(userId, rawDays = DEFAULT_WINDOW_DAYS) {
  const windowDays = normalizeAnalyticsWindow(rawDays);

  const [summaryRes, timelineRes, projectsRes, distributionRes] = await Promise.all([
    // 1. Resumen global (evita producto cartesiano mediante subqueries por anuncio)
    db.query(
      `SELECT COALESCE(SUM(sub.likes_count), 0)::int AS total_likes,
              COALESCE(AVG(NULLIF(sub.avg_rating, 0)), 0)::numeric(3,2) AS avg_rating,
              COUNT(*)::int AS total_announcements
       FROM (
         SELECT a.id,
                (SELECT COUNT(*) FROM likes WHERE announcement_id = a.id AND reverted_at IS NULL AND is_accidental = false) AS likes_count,
                (SELECT COALESCE(AVG(stars), 0) FROM ratings WHERE announcement_id = a.id AND reverted_at IS NULL AND is_accidental = false) AS avg_rating
         FROM announcements a
         JOIN projects p ON p.id = a.project_id
         WHERE p.user_id = $1
       ) sub`,
      [userId],
    ),

    // 2. Serie temporal continua de los últimos N días (sin huecos en días con 0 actividad)
    db.query(
      `WITH days AS (
         SELECT generate_series(
           CURRENT_DATE - (($2::int - 1) * INTERVAL '1 day'),
           CURRENT_DATE,
           INTERVAL '1 day'
         )::date AS day
       ),
       daily_likes AS (
         SELECT l.created_at::date AS day, COUNT(*)::int AS likes_count
         FROM likes l
         JOIN announcements a ON a.id = l.announcement_id
         JOIN projects p ON p.id = a.project_id
         WHERE p.user_id = $1
           AND l.reverted_at IS NULL
           AND l.is_accidental = false
           AND l.created_at::date >= CURRENT_DATE - (($2::int - 1) * INTERVAL '1 day')
         GROUP BY l.created_at::date
       ),
       daily_ratings AS (
         SELECT COALESCE(r.modified_at, r.created_at)::date AS day,
                COUNT(*)::int AS ratings_count
         FROM ratings r
         JOIN announcements a ON a.id = r.announcement_id
         JOIN projects p ON p.id = a.project_id
         WHERE p.user_id = $1
           AND r.reverted_at IS NULL
           AND r.is_accidental = false
           AND COALESCE(r.modified_at, r.created_at)::date >= CURRENT_DATE - (($2::int - 1) * INTERVAL '1 day')
         GROUP BY COALESCE(r.modified_at, r.created_at)::date
       )
       SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              COALESCE(dl.likes_count, 0)::int AS likes,
              COALESCE(dr.ratings_count, 0)::int AS ratings_count
       FROM days d
       LEFT JOIN daily_likes dl ON dl.day = d.day
       LEFT JOIN daily_ratings dr ON dr.day = d.day
       ORDER BY d.day ASC`,
      [userId, windowDays],
    ),

    // 3. Comparativa de rendimiento por proyecto
    db.query(
      `SELECT p.id,
              p.name,
              p.status,
              COUNT(DISTINCT a.id)::int AS announcements_count,
              COUNT(DISTINCT CASE WHEN a.status = 'active' THEN a.id END)::int AS active_announcements_count,
              (
                SELECT COUNT(*)::int
                FROM likes l
                JOIN announcements a2 ON a2.id = l.announcement_id
                WHERE a2.project_id = p.id
                  AND l.reverted_at IS NULL
                  AND l.is_accidental = false
              ) AS likes_count,
              (
                SELECT COUNT(*)::int
                FROM ratings r
                JOIN announcements a3 ON a3.id = r.announcement_id
                WHERE a3.project_id = p.id
                  AND r.reverted_at IS NULL
                  AND r.is_accidental = false
              ) AS ratings_count,
              (
                SELECT COALESCE(AVG(r2.stars)::numeric(3,2), 0)
                FROM ratings r2
                JOIN announcements a4 ON a4.id = r2.announcement_id
                WHERE a4.project_id = p.id
                  AND r2.reverted_at IS NULL
                  AND r2.is_accidental = false
              ) AS avg_rating
       FROM projects p
       LEFT JOIN announcements a ON a.project_id = p.id
       WHERE p.user_id = $1
       GROUP BY p.id, p.name, p.status, p.created_at
       ORDER BY likes_count DESC, avg_rating DESC, p.created_at DESC`,
      [userId],
    ),

    // 4. Distribución de calificaciones válidas (1 a 3 estrellas)
    db.query(
      `SELECT COUNT(*) FILTER (WHERE r.stars = 1)::int AS stars_1,
              COUNT(*) FILTER (WHERE r.stars = 2)::int AS stars_2,
              COUNT(*) FILTER (WHERE r.stars = 3)::int AS stars_3,
              COUNT(*)::int AS total_ratings
       FROM ratings r
       JOIN announcements a ON a.id = r.announcement_id
       JOIN projects p ON p.id = a.project_id
       WHERE p.user_id = $1
         AND r.reverted_at IS NULL
         AND r.is_accidental = false`,
      [userId],
    ),
  ]);

  const summaryRow = summaryRes.rows[0] || {};
  const distRow = distributionRes.rows[0] || {};

  return {
    metrics: {
      total_likes: Number(summaryRow.total_likes) || 0,
      avg_rating: Number(summaryRow.avg_rating) || 0,
      total_announcements: Number(summaryRow.total_announcements) || 0,
    },
    analytics: {
      window_days: windowDays,
      timeline: (timelineRes.rows || []).map((row) => ({
        date: row.date,
        likes: Number(row.likes) || 0,
        ratings_count: Number(row.ratings_count) || 0,
      })),
      projects_breakdown: (projectsRes.rows || []).map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        announcements_count: Number(row.announcements_count) || 0,
        active_announcements_count: Number(row.active_announcements_count) || 0,
        likes_count: Number(row.likes_count) || 0,
        ratings_count: Number(row.ratings_count) || 0,
        avg_rating: Number(row.avg_rating) || 0,
      })),
      ratings_distribution: {
        stars_1: Number(distRow.stars_1) || 0,
        stars_2: Number(distRow.stars_2) || 0,
        stars_3: Number(distRow.stars_3) || 0,
        total_ratings: Number(distRow.total_ratings) || 0,
      },
    },
  };
}

module.exports = {
  ALLOWED_WINDOWS,
  DEFAULT_WINDOW_DAYS,
  normalizeAnalyticsWindow,
  getProjectMetrics,
  getEntrepreneurAnalytics,
};
