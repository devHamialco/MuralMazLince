import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AnnouncementCard from '../components/AnnouncementCard';

const baseAnnouncement = {
  id: 77,
  title: 'Brownies artesanales UAdeO',
  description: 'Recién horneados en campus Mazatlán',
  project_name: 'Dulce Lince',
  project_id: 5,
  category: 'Alimentos y bebidas',
  likes_count: 4,
  avg_rating: 2.8,
  created_at: new Date().toISOString(),
};

describe('AnnouncementCard', () => {
  it('renderiza título, proyecto, fallback Sin imagen y oculta reporte a visitantes', () => {
    render(
      <MemoryRouter>
        <AnnouncementCard announcement={baseAnnouncement} isAuthenticated={false} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Brownies artesanales UAdeO' })).toHaveAttribute(
      'href',
      '/announcement/77',
    );
    expect(screen.getByRole('link', { name: 'Dulce Lince' })).toHaveAttribute(
      'href',
      '/proyecto/5',
    );
    expect(screen.getByText('Sin imagen')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reportar anuncio' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dar me gusta' })).toBeDisabled();
  });

  it('aplica actualización optimista de like y revierte el contador si la API falla', async () => {
    const user = userEvent.setup();
    const onLike = vi.fn().mockRejectedValueOnce(new Error('Network error'));
    const onReport = vi.fn();

    render(
      <MemoryRouter>
        <AnnouncementCard
          announcement={baseAnnouncement}
          isAuthenticated
          userLiked={false}
          onLike={onLike}
          onReport={onReport}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dar me gusta' }));

    await waitFor(() => {
      expect(onLike).toHaveBeenCalledWith(77);
      // Tras el fallo se revierte al valor inicial 4
      expect(screen.getByText('4')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Reportar anuncio' }));
    expect(onReport).toHaveBeenCalledWith(77);
  });
});
