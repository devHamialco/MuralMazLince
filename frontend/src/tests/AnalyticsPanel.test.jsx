import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AnalyticsPanel from '../components/AnalyticsPanel';

const sampleAnalytics = {
  window_days: 14,
  timeline: [
    { date: '2026-12-30', likes: 3, ratings_count: 1 },
    { date: '2026-12-31', likes: 6, ratings_count: 2 },
  ],
  projects_breakdown: [
    {
      id: 1,
      name: 'Postres Lince',
      status: 'active',
      announcements_count: 3,
      active_announcements_count: 2,
      likes_count: 7,
      ratings_count: 2,
      avg_rating: 2.9,
    },
    {
      id: 2,
      name: 'Accesorios UAdeO',
      status: 'suspended',
      announcements_count: 1,
      active_announcements_count: 0,
      likes_count: 2,
      ratings_count: 1,
      avg_rating: 2.0,
    },
  ],
  ratings_distribution: {
    stars_1: 0,
    stars_2: 1,
    stars_3: 3,
    total_ratings: 4,
  },
};

describe('AnalyticsPanel', () => {
  it('muestra estado vacío cuando aún no existen proyectos ni actividad', async () => {
    const user = userEvent.setup();
    const onCreateProject = vi.fn();

    render(
      <AnalyticsPanel
        analytics={{
          window_days: 14,
          timeline: [],
          projects_breakdown: [],
          ratings_distribution: { stars_1: 0, stars_2: 0, stars_3: 0, total_ratings: 0 },
        }}
        onCreateProject={onCreateProject}
      />,
    );

    expect(screen.getByText('Aún no hay datos para graficar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear proyecto' }));
    expect(onCreateProject).toHaveBeenCalledTimes(1);
  });

  it('renderiza gráfica SVG de tendencia, comparativa por proyecto y distribución de estrellas', () => {
    render(<AnalyticsPanel analytics={sampleAnalytics} windowDays={14} />);

    // Gráfica SVG accesible con totales sumados (3+6=9 likes, 1+2=3 calificaciones)
    expect(
      screen.getByRole('img', {
        name: /Gráfica de evolución en los últimos 14 días: 9 me gusta y 3 calificaciones/i,
      }),
    ).toBeInTheDocument();

    // Proyectos desglosados
    expect(screen.getByText('Postres Lince')).toBeInTheDocument();
    expect(screen.getByText('Accesorios UAdeO')).toBeInTheDocument();
    expect(screen.getByText('2.9')).toBeInTheDocument();

    // Distribución porcentual (3 de 4 = 75%, 1 de 4 = 25%)
    expect(screen.getByText('3 (75%)')).toBeInTheDocument();
    expect(screen.getByText('1 (25%)')).toBeInTheDocument();
    expect(screen.getByText('0 (0%)')).toBeInTheDocument();
  });

  it('permite cambiar la ventana temporal entre 7, 14 y 30 días', async () => {
    const user = userEvent.setup();
    const onWindowChange = vi.fn();

    render(
      <AnalyticsPanel
        analytics={sampleAnalytics}
        windowDays={14}
        onWindowChange={onWindowChange}
      />,
    );

    const btn14 = screen.getByRole('button', { name: '14 días' });
    const btn30 = screen.getByRole('button', { name: '30 días' });

    expect(btn14).toHaveAttribute('aria-pressed', 'true');
    expect(btn30).toHaveAttribute('aria-pressed', 'false');

    await user.click(btn30);
    expect(onWindowChange).toHaveBeenCalledWith(30);
  });
});
