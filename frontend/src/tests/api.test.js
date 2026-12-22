import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import api from '../services/api';

const makeHeaders = (map = {}) => ({
  get: (key) => {
    const lower = key.toLowerCase();
    const entry = Object.entries(map).find(([k]) => k.toLowerCase() === lower);
    return entry ? entry[1] : null;
  },
});

describe('ApiClient (services/api.js)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('envía credentials: include y Content-Type JSON en peticiones estándar', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: makeHeaders({ 'content-type': 'application/json' }),
      json: async () => ({ user: { id: 1, role: 'entrepreneur' } }),
    });

    const res = await api.login('22050544', 'secreto123');

    expect(res.status).toBe(200);
    expect(res.data.user.role).toBe('entrepreneur');
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledOptions] = globalThis.fetch.mock.calls[0];
    expect(calledUrl).toMatch(/\/auth\/login$/);
    expect(calledOptions.credentials).toBe('include');
    expect(calledOptions.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(calledOptions.body)).toEqual({
      matricula: '22050544',
      password: 'secreto123',
    });
  });

  it('omite Content-Type manual cuando el body es FormData (subida de anuncios)', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      headers: makeHeaders({ 'content-type': 'application/json' }),
      json: async () => ({ announcement: { id: 42 } }),
    });

    const formData = new FormData();
    formData.append('title', 'Tacos Lince');
    await api.createAnnouncement(formData);

    const [, calledOptions] = globalThis.fetch.mock.calls[0];
    expect(calledOptions.headers['Content-Type']).toBeUndefined();
    expect(calledOptions.body).toBe(formData);
  });

  it('construye query params de cursor, categoría y límite en getAnnouncements', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: makeHeaders({ 'content-type': 'application/json' }),
      json: async () => ({ announcements: [] }),
    });

    await api.getAnnouncements(15, 'Alimentos y bebidas', 20);

    const [calledUrl] = globalThis.fetch.mock.calls[0];
    expect(calledUrl).toContain('cursor=15');
    expect(calledUrl).toContain('category=Alimentos+y+bebidas');
    expect(calledUrl).toContain('limit=20');
  });

  it('propaga errores JSON del backend adjuntando status y data', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      headers: makeHeaders({ 'content-type': 'application/json' }),
      json: async () => ({ error: 'Ya reportaste este anuncio' }),
    });

    await expect(api.reportAnnouncement(9, 'false_info')).rejects.toMatchObject({
      message: 'Ya reportaste este anuncio',
      status: 409,
      data: { error: 'Ya reportaste este anuncio' },
    });
    spy.mockRestore();
  });

  it('traduce HTTP 429 con Retry-After en un mensaje legible para el usuario', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: makeHeaders({
        'content-type': 'text/plain',
        'retry-after': '120',
      }),
      text: async () => 'Too Many Requests',
    });

    await expect(api.login('22050544')).rejects.toThrow(/2 minuto\(s\)/);
    spy.mockRestore();
  });

  it('no expone HTML crudo de proxies en mensajes de error 502', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 502,
      headers: makeHeaders({ 'content-type': 'text/html' }),
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });

    await expect(api.getMe()).rejects.toThrow('Error del servidor (HTTP 502)');
    spy.mockRestore();
  });
});
