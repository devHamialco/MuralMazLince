import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { NotificationProvider, useNotification } from '../context/NotificationContext';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    getMe: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    registerStudent: vi.fn(),
    registerEntrepreneur: vi.fn(),
    getNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
  },
}));

function AuthProbe() {
  const { user, loading, isAuthenticated, role, isAdmin, login, logout } = useAuth();
  if (loading) return <span>loading-auth</span>;
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? 'yes' : 'no'}</span>
      <span data-testid="auth-role">{role || 'none'}</span>
      <span data-testid="auth-admin">{isAdmin() ? 'admin' : 'regular'}</span>
      <span data-testid="auth-name">{user?.display_name || user?.matricula || 'guest'}</span>
      <button type="button" onClick={() => login('22050544', 'pass123')}>
        do-login
      </button>
      <button type="button" onClick={() => logout()}>
        do-logout
      </button>
    </div>
  );
}

function NotificationProbe() {
  const {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotification();

  return (
    <div>
      <span data-testid="notif-loading">{loading ? 'loading' : 'ready'}</span>
      <span data-testid="notif-unread">{unreadCount}</span>
      <span data-testid="notif-total">{notifications.length}</span>
      <button type="button" onClick={loadNotifications}>
        load-notifs
      </button>
      <button type="button" onClick={() => markAsRead(10)}>
        read-10
      </button>
      <button type="button" onClick={markAllAsRead}>
        read-all
      </button>
    </div>
  );
}

describe('AuthContext & NotificationContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inicializa sesión desde /auth/me y permite login y logout', async () => {
    const user = userEvent.setup();
    api.getMe.mockRejectedValueOnce(new Error('Unauthorized'));
    api.login.mockResolvedValueOnce({
      data: { user: { id: 7, matricula: '22050544', role: 'admin', display_name: 'Admin Lince' } },
      status: 200,
    });
    api.logout.mockResolvedValueOnce({ data: {}, status: 200 });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('no');
    });
    expect(screen.getByTestId('auth-name')).toHaveTextContent('guest');

    await user.click(screen.getByRole('button', { name: 'do-login' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('yes');
    });
    expect(screen.getByTestId('auth-role')).toHaveTextContent('admin');
    expect(screen.getByTestId('auth-admin')).toHaveTextContent('admin');
    expect(screen.getByTestId('auth-name')).toHaveTextContent('Admin Lince');

    await user.click(screen.getByRole('button', { name: 'do-logout' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('no');
    });
  });

  it('sincroniza lectura individual y total de notificaciones con la API', async () => {
    const user = userEvent.setup();
    api.getNotifications.mockResolvedValueOnce({
      data: {
        notifications: [
          { id: 10, message: 'Anuncio aprobado', is_read: false },
          { id: 11, message: 'Por vencer', is_read: false },
          { id: 12, message: 'Anterior', is_read: true },
        ],
      },
      status: 200,
    });
    api.markNotificationRead.mockResolvedValueOnce({ data: {}, status: 200 });
    api.markAllNotificationsRead.mockResolvedValueOnce({ data: {}, status: 200 });

    render(
      <NotificationProvider>
        <NotificationProbe />
      </NotificationProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'load-notifs' }));

    await waitFor(() => {
      expect(screen.getByTestId('notif-loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('notif-total')).toHaveTextContent('3');
    expect(screen.getByTestId('notif-unread')).toHaveTextContent('2');

    await user.click(screen.getByRole('button', { name: 'read-10' }));

    await waitFor(() => {
      expect(api.markNotificationRead).toHaveBeenCalledWith(10);
      expect(screen.getByTestId('notif-unread')).toHaveTextContent('1');
    });

    await user.click(screen.getByRole('button', { name: 'read-all' }));

    await waitFor(() => {
      expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('notif-unread')).toHaveTextContent('0');
    });
  });
});
