import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Login from '../pages/Login';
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
    request: vi.fn(),
  },
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/" element={<div>Feed Principal</div>} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<div>Panel Emprendedor</div>} />
        <Route path="/admin" element={<div>Consola Admin</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Login Page', () => {
  const loginMock = vi.fn();
  const showToastMock = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      login: loginMock,
      logout: vi.fn(),
    });
    useNotification.mockReturnValue({
      showToast: showToastMock,
      unreadCount: 0,
    });
    api.request.mockResolvedValue({ data: { requiresPassword: false }, status: 200 });
  });

  it('mantiene deshabilitado Continuar con matrículas inválidas (no inician con 2 o < 8 dígitos)', async () => {
    const user = userEvent.setup();
    renderLogin();

    const input = screen.getByLabelText(/Matrícula/i);
    const submitBtn = screen.getByRole('button', { name: 'Continuar' });

    expect(submitBtn).toBeDisabled();

    await user.type(input, '30240001');
    expect(submitBtn).toBeDisabled();
    expect(api.request).not.toHaveBeenCalled();
  });

  it('inicia sesión sin contraseña para estudiante registrado y redirige al Feed', async () => {
    const user = userEvent.setup();
    api.request.mockResolvedValueOnce({ data: { requiresPassword: false }, status: 200 });
    loginMock.mockResolvedValueOnce({
      id: 1,
      matricula: '20240001',
      role: 'visitor_registered',
    });

    renderLogin();

    await user.type(screen.getByLabelText(/Matrícula/i), '20240001');

    const submitBtn = screen.getByRole('button', { name: 'Continuar' });
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('20240001', null);
      expect(screen.getByText('Feed Principal')).toBeInTheDocument();
    });
  });

  it('solicita contraseña proactivamente para emprendedor y redirige a /dashboard', async () => {
    const user = userEvent.setup();
    api.request.mockResolvedValueOnce({ data: { requiresPassword: true }, status: 200 });
    loginMock.mockResolvedValueOnce({
      id: 9,
      matricula: '22050544',
      role: 'entrepreneur',
      display_name: 'Café Lince',
    });

    renderLogin();

    await user.type(screen.getByLabelText(/Matrícula/i), '22050544');

    // Tras el debounce de 300 ms aparece el campo Contraseña
    const passwordInput = await screen.findByLabelText(/Contraseña/i, {}, { timeout: 2500 });
    expect(api.request).toHaveBeenCalledWith('/auth/login/check', {
      method: 'POST',
      body: JSON.stringify({ matricula: '22050544' }),
    });
    const submitBtn = screen.getByRole('button', { name: 'Continuar' });
    expect(submitBtn).toBeDisabled();

    await user.type(passwordInput, 'MiClaveSegura1');
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('22050544', 'MiClaveSegura1');
      expect(showToastMock).toHaveBeenCalledWith('Bienvenido, Café Lince', 'success');
      expect(screen.getByText('Panel Emprendedor')).toBeInTheDocument();
    });
  });
});
