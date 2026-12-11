/**
 * @fileoverview NotificationContext — Toast y notificaciones en memoria (T15, implementacion-11.md)
 *
 * Gestiona dos capas de notificaciones:
 *   1. Toast efímero: mensaje flotante con auto-dismiss configurable.
 *   2. Notificaciones de usuario: lista en memoria sincronizada con la API
 *      (tipos: approved, rejected, pending, expiring_soon, shadowban).
 *
 * No persiste en localStorage. El estado se sincroniza desde la API
 * cuando el panel de notificaciones se monta (RF-25).
 *
 * Referencia: SRS RF-25, SAD COMP-10, wireframes-spec WF-3.4.4
 */
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
} from 'react';
import PropTypes from 'prop-types';
import api from '../services/api';
import { api as logApi, error as logError } from '../utils/logger';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState(null);
  // Arranca en `true`: hasta que loadNotifications() resuelva no hay lista
  // confiable, así el panel nunca muestra el vacío falso (N5).
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /**
   * Muestra un toast; ToastNotification controla su cierre automático.
   *
   * @param {string} message - Texto visible al usuario.
   * @param {'info'|'success'|'warning'|'error'} [type='info'] - Tipo semántico del toast.
   * @returns {void}
   */
  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
  }, []);

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  /**
   * Agrega una notificación al inicio de la lista e incrementa `unreadCount`.
  * Usar cuando el backend emite una notificación nueva que aún no está
  * en el estado.
   *
  * @param {object} notification Datos de la notificación devueltos por la API.
   * @returns {void}
   */
  const addNotification = useCallback((notification) => {
    setNotifications((prev) => [notification, ...prev]);
    setUnreadCount((prev) => prev + 1);
  }, []);

  /**
   * Marca una notificación específica como leída en el backend y actualiza el estado local.
   *
   * @param {number} id - ID de la notificación.
   * @returns {Promise<void>}
   */
  const markAsRead = useCallback(async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => {
        const next = prev.map((n) => (
          n.id === id ? { ...n, is_read: true, read: true } : n
        ));
        setUnreadCount(next.filter((n) => !n.is_read && !n.read).length);
        return next;
      });
    } catch (err) {
      logError('Failed to mark notification as read:', err.message);
      showToast('No se pudo marcar la notificación como leída', 'error');
    }
  }, [showToast]);

  /**
   * Marca todas las notificaciones como leídas en el backend y resetea `unreadCount` a 0.
   *
   * @returns {Promise<void>}
   */
  const markAllAsRead = useCallback(async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true, read: true })));
      setUnreadCount(0);
    } catch (err) {
      logError('Failed to mark all notifications as read:', err.message);
      showToast('No se pudieron marcar las notificaciones como leídas', 'error');
    }
  }, [showToast]);

  /**
   * Vacía la lista de notificaciones y resetea el contador.
   * Útil al cerrar sesión para evitar que datos de un usuario
   * queden visibles para el siguiente.
   *
   * @returns {void}
   */
  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  /**
   * Carga las notificaciones desde la API y actualiza el estado.
   * Debe llamarse al montar el panel de notificaciones o al iniciar sesión.
   * Expone `loading` y `error` para que el panel diferencie "cargando",
   * "error" y "vacío real" (N5).
   *
   * @returns {Promise<void>}
   */
  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.getNotifications();
      const notifs = response.data.notifications || [];
      setNotifications(notifs);
      const unread = notifs.filter((n) => !n.is_read && !n.read).length;
      setUnreadCount(unread);
      logApi('GET', '/notifications', 'Loaded', notifs.length, 'notifications');
    } catch (err) {
      logError('Failed to load notifications:', err.message);
      setError(err.message || 'Error al cargar notificaciones');
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo(() => ({
    notifications,
    unreadCount,
    toast,
    loading,
    error,
    showToast,
    hideToast,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    loadNotifications,
  }), [
    notifications,
    unreadCount,
    toast,
    loading,
    error,
    showToast,
    hideToast,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    loadNotifications,
  ]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

/**
 * Hook que expone el contexto de notificaciones.
 * Debe usarse dentro de un árbol envuelto por `<NotificationProvider>`.
 *
 * @returns {{ notifications: Array, unreadCount: number, toast: object|null,
 *             loading: boolean, error: string|null, showToast: Function,
 *             addNotification: Function, markAsRead: Function,
 *             markAllAsRead: Function, clearNotifications: Function, loadNotifications: Function }}
 * @throws {Error} Si se usa fuera del árbol de `NotificationProvider`.
 */
export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
}

NotificationProvider.propTypes = {
  children: PropTypes.node.isRequired,
};
