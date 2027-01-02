jest.mock('../../src/db', () => ({
  query: jest.fn(),
}));

const db = require('../../src/db');
const {
  normalizeAnalyticsWindow,
  getProjectMetrics,
  getEntrepreneurAnalytics,
} = require('../../src/services/metricsService');

describe('metricsService — Analíticas del Emprendedor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normaliza la ventana de días a 7, 14 o 30 (default 14)', () => {
    expect(normalizeAnalyticsWindow(7)).toBe(7);
    expect(normalizeAnalyticsWindow('30')).toBe(30);
    expect(normalizeAnalyticsWindow('14')).toBe(14);
    expect(normalizeAnalyticsWindow(99)).toBe(14);
    expect(normalizeAnalyticsWindow(undefined)).toBe(14);
    expect(normalizeAnalyticsWindow('abc')).toBe(14);
  });

  it('calcula métricas individuales de un proyecto convirtiendo tipos numéricos', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ valid_likes: '9' }] })
      .mockResolvedValueOnce({ rows: [{ avg_rating: '2.75' }] });

    const res = await getProjectMetrics(12);
    expect(res).toEqual({
      valid_likes: 9,
      avg_rating: 2.75,
    });
  });

  it('ensambla resumen global, timeline diario, desglose por proyecto y distribución 1★-3★', async () => {
    db.query
      .mockResolvedValueOnce({
        rows: [{ total_likes: '15', avg_rating: '2.67', total_announcements: '4' }],
      })
      .mockResolvedValueOnce({
        rows: [
          { date: '2026-12-30', likes: '2', ratings_count: '1' },
          { date: '2026-12-31', likes: '5', ratings_count: '2' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            name: 'Café Lince',
            status: 'active',
            announcements_count: '3',
            active_announcements_count: '2',
            likes_count: '11',
            ratings_count: '4',
            avg_rating: '2.80',
          },
          {
            id: 11,
            name: 'Stickers Maz',
            status: 'suspended',
            announcements_count: '1',
            active_announcements_count: '0',
            likes_count: '4',
            ratings_count: '2',
            avg_rating: '2.50',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{
          stars_1: '1',
          stars_2: '2',
          stars_3: '3',
          total_ratings: '6',
        }],
      });

    const payload = await getEntrepreneurAnalytics(4, '7');

    expect(db.query).toHaveBeenCalledTimes(4);
    expect(payload).toEqual({
      metrics: {
        total_likes: 15,
        avg_rating: 2.67,
        total_announcements: 4,
      },
      analytics: {
        window_days: 7,
        timeline: [
          { date: '2026-12-30', likes: 2, ratings_count: 1 },
          { date: '2026-12-31', likes: 5, ratings_count: 2 },
        ],
        projects_breakdown: [
          {
            id: 10,
            name: 'Café Lince',
            status: 'active',
            announcements_count: 3,
            active_announcements_count: 2,
            likes_count: 11,
            ratings_count: 4,
            avg_rating: 2.8,
          },
          {
            id: 11,
            name: 'Stickers Maz',
            status: 'suspended',
            announcements_count: 1,
            active_announcements_count: 0,
            likes_count: 4,
            ratings_count: 2,
            avg_rating: 2.5,
          },
        ],
        ratings_distribution: {
          stars_1: 1,
          stars_2: 2,
          stars_3: 3,
          total_ratings: 6,
        },
      },
    });
  });
});
