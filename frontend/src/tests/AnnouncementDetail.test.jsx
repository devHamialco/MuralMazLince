import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AnnouncementDetail from '../pages/AnnouncementDetail';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import api from '../services/api';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../context/NotificationContext', () => ({
  useNotification: vi.fn(),
}));

vi.mock('../services/api', () => ({
  default: {
    getAnnouncement: vi.fn(),
    toggleLike: vi.fn(),
    setRating: vi.fn(),
    removeRating: vi.fn(),
    reportAnnouncement: vi.fn(),
  },
}));

const sampleAnnouncement = {
  id: 50,
  title: 'Galletas decoradas',
  description: 'Pedidos personalizados para eventos universitarios.',
  project_name: 'Repostería Lince',
  project_id: 3,
  category: 'Alimentos y bebidas',
  wa_link: 'https://wa.me/526691234567',
  instagram_handle: '@reposterialince',
  classroom_location: 'Edificio B, Aula 12',
  likes_count: 8,
  avg_rating: 2.7,
};

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/announcement/50']}>
      <Routes>
        <Route path="/announcement/:id" element={<AnnouncementDetail />} />
        <Route path="/login" element={<div>Login Page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AnnouncementDetail Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useNotification.mockReturnValue({
      showToast: vi.fn(),
      unreadCount: 0,
    });
  });

  it('oculta canales de contacto, valoración y reporte a visitantes no autenticados', async () => {
    useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
    });
    api.getAnnouncement.mockResolvedValueOnce({
      data: {
        announcement: {
          ...sampleAnnouncement,
          wa_link: null,
          instagram_handle: null,
          classroom_location: null,
        },
      },
      status: 200,
    });

    renderDetail();

    expect(await screen.findByRole('heading', { name: 'Galletas decoradas' })).toBeInTheDocument();
    expect(screen.getByText(/Inicia sesión para ver los datos de contacto/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Contactar por WhatsApp/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Tu opinión')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reportar anuncio/i })).not.toBeInTheDocument();
  });

  it('muestra enlaces protegidos wa.me/Instagram, permite valorar y dar like con sesión activa', async () => {
    const user = userEvent.setup();
    useAuth.mockReturnValue({
      user: { id: 4, role: 'entrepreneur', display_name: 'Emprendedor' },
      isAuthenticated: true,
    });
    api.getAnnouncement.mockResolvedValue({
      data: {
        announcement: sampleAnnouncement,
        user_liked: false,
        user_rating: 0,
        user_reported: false,
      },
      status: 200,
    });
    api.toggleLike.mockResolvedValueOnce({ data: { liked: true }, status: 200 });
    api.setRating.mockResolvedValueOnce({ data: { stars: 3 }, status: 200 });

    renderDetail();

    const waAnchor = await screen.findByRole('link', { name: /Contactar por WhatsApp/i });
    expect(waAnchor).toHaveAttribute('href', 'https://wa.me/526691234567');
    expect(screen.getByRole('link', { name: /@reposterialince/i })).toHaveAttribute(
      'href',
      'https://instagram.com/reposterialince',
    );
    expect(screen.getByText('Edificio B, Aula 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reportar anuncio/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dar me gusta' }));
    await waitFor(() => {
      expect(api.toggleLike).toHaveBeenCalledWith('50');
    });

    await user.click(screen.getByRole('radio', { name: '3 de 3 estrellas' }));
    await waitFor(() => {
      expect(api.setRating).toHaveBeenCalledWith('50', 3);
    });
  });
});
