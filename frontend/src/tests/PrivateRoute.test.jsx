import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PrivateRoute from '../components/PrivateRoute';
import { useAuth } from '../context/AuthContext';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function renderWithRoutes(initialPath, allowedRoles = null) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/" element={<div>Vista Inicio</div>} />
        <Route path="/login" element={<div>Vista Login</div>} />
        <Route
          path="/protegida"
          element={(
            <PrivateRoute allowedRoles={allowedRoles}>
              <div>Contenido Protegido</div>
            </PrivateRoute>
          )}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PrivateRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra spinner mientras se verifica la sesión activa', () => {
    useAuth.mockReturnValue({ user: null, loading: true });

    renderWithRoutes('/protegida');

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Contenido Protegido')).not.toBeInTheDocument();
  });

  it('redirige visitantes sin sesión a /login (protegiendo privacidad de contacto)', () => {
    useAuth.mockReturnValue({ user: null, loading: false });

    renderWithRoutes('/protegida');

    expect(screen.getByText('Vista Login')).toBeInTheDocument();
    expect(screen.queryByText('Contenido Protegido')).not.toBeInTheDocument();
  });

  it('redirige al inicio cuando el rol del usuario no está autorizado', () => {
    useAuth.mockReturnValue({
      user: { id: 1, role: 'visitor_registered' },
      loading: false,
    });

    renderWithRoutes('/protegida', ['admin']);

    expect(screen.getByText('Vista Inicio')).toBeInTheDocument();
    expect(screen.queryByText('Contenido Protegido')).not.toBeInTheDocument();
  });

  it('renderiza el contenido protegido cuando el usuario posee un rol permitido', () => {
    useAuth.mockReturnValue({
      user: { id: 2, role: 'entrepreneur' },
      loading: false,
    });

    renderWithRoutes('/protegida', ['entrepreneur', 'admin']);

    expect(screen.getByText('Contenido Protegido')).toBeInTheDocument();
  });
});
