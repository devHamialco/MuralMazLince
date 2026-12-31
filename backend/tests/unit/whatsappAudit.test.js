const {
  extractTokenCookie,
  inspectBodyForLeak,
  buildAuditEndpoints,
  setupAuthCookies,
  runAudit,
} = require('../security/whatsapp_audit');

function mockResponse({ status = 200, jsonBody = {}, setCookie = null } = {}) {
  const textBody = typeof jsonBody === 'string' ? jsonBody : JSON.stringify(jsonBody);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      raw: () => (setCookie ? { 'set-cookie': [setCookie] } : {}),
      get: (key) => (key.toLowerCase() === 'set-cookie' ? setCookie : null),
    },
    json: async () => (typeof jsonBody === 'string' ? JSON.parse(jsonBody) : jsonBody),
    text: async () => textBody,
  };
}

describe('WhatsApp Security Audit (MET-07 / RNF-04)', () => {
  it('extrae correctamente la cookie HttpOnly token desde encabezados Set-Cookie', () => {
    const res = mockResponse({
      setCookie: 'token=eyJhbGciOiJIUzI1NiJ9.abc.def; Path=/; HttpOnly; SameSite=Lax',
    });
    expect(extractTokenCookie(res)).toBe('token=eyJhbGciOiJIUzI1NiJ9.abc.def');
    expect(extractTokenCookie(mockResponse())).toBe('');
  });

  it('permite enlaces legítimos https://wa.me/<digits> pero detecta whatsapp_number o texto plano', () => {
    const safeBody = JSON.stringify({
      announcement: {
        id: 5,
        title: 'Tacos Lince',
        wa_link: 'https://wa.me/526692345678',
      },
    });
    expect(inspectBodyForLeak(safeBody, '+526692345678')).toEqual({
      fieldExposed: false,
      whatsappExposed: false,
      patternFound: false,
    });

    const leakedFieldBody = JSON.stringify({
      entrepreneur: {
        id: 2,
        whatsapp_number: '+526692345678',
        wa_link: 'https://wa.me/526692345678',
      },
    });
    const fieldLeak = inspectBodyForLeak(leakedFieldBody, '+526692345678');
    expect(fieldLeak.fieldExposed).toBe(true);
    expect(fieldLeak.whatsappExposed).toBe(true);
    expect(fieldLeak.patternFound).toBe(true);

    const leakedPlainDigits = JSON.stringify({
      description: 'Contáctame directo al 6692345678 en campus',
    });
    expect(inspectBodyForLeak(leakedPlainDigits, '+526692345678').whatsappExposed).toBe(true);
  });

  it('construye los 15 escenarios de auditoría interpolando IDs reales', () => {
    const endpoints = buildAuditEndpoints({
      announcementId: 42,
      projectId: 11,
      entrepreneurId: 8,
    });
    expect(endpoints).toHaveLength(15);
    expect(endpoints).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: '/announcements/42', auth: 'ROL02' }),
        expect.objectContaining({ path: '/projects/public/11', auth: 'ROL02' }),
        expect.objectContaining({ path: '/auth/profile/8', auth: 'ROL02' }),
        expect.objectContaining({ path: '/admin/announcements', auth: 'ROL04' }),
      ]),
    );
  });

  it('autentica ROL02, ROL03 y ROL04 con cookies reales y detecta violaciones cuando hay fuga', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const prevAdminMat = process.env.ADMIN_MATRICULA;
    const prevAdminPass = process.env.ADMIN_DEFAULT_PASSWORD;
    process.env.ADMIN_MATRICULA = '22050544';
    process.env.ADMIN_DEFAULT_PASSWORD = 'AdminPassword123';

    const createFetchStub = ({ injectLeakOnAdmin = false } = {}) => jest.fn(async (url, opts = {}) => {
      const method = opts.method || 'GET';
      const cookie = opts.headers?.Cookie || '';

      if (method === 'POST' && url.endsWith('/auth/register/student')) {
        return mockResponse({ status: 201, jsonBody: { userId: 101 } });
      }
      if (method === 'POST' && url.endsWith('/auth/register/entrepreneur')) {
        return mockResponse({
          status: 201,
          jsonBody: { userId: 202, user: { id: 202 } },
          setCookie: 'token=cookie_rol03; Path=/; HttpOnly',
        });
      }
      if (method === 'POST' && url.endsWith('/auth/login')) {
        const body = JSON.parse(opts.body);
        const roleToken = body.matricula === '22050544' ? 'cookie_rol04' : 'cookie_rol02';
        return mockResponse({
          status: 200,
          jsonBody: { message: 'ok' },
          setCookie: `token=${roleToken}; Path=/; HttpOnly`,
        });
      }
      if (method === 'POST' && url.endsWith('/projects')) {
        return mockResponse({ status: 201, jsonBody: { project: { id: 303 } } });
      }
      if (method === 'POST' && url.endsWith('/announcements')) {
        return mockResponse({ status: 201, jsonBody: { announcement: { id: 404 } } });
      }

      // Rutas que exigen autenticación cuando auth === null
      if (!cookie && (url.includes('/projects/public/') || url.includes('/auth/profile/'))) {
        return mockResponse({ status: 401, jsonBody: { error: 'No autenticado' } });
      }

      if (injectLeakOnAdmin && url.endsWith('/admin/announcements')) {
        return mockResponse({
          status: 200,
          jsonBody: { announcements: [{ id: 404, whatsapp_number: '+526692345678' }] },
        });
      }

      return mockResponse({
        status: 200,
        jsonBody: {
          ok: true,
          wa_link: cookie ? 'https://wa.me/526692345678' : null,
        },
      });
    });

    try {
      const cleanFetch = createFetchStub({ injectLeakOnAdmin: false });
      const setup = await setupAuthCookies({
        baseUrl: 'http://audit.local',
        targetWhatsapp: '+526692345678',
        databaseUrl: null,
        fetchImpl: cleanFetch,
      });

      expect(setup.cookies).toEqual({
        ROL02: 'token=cookie_rol02',
        ROL03: 'token=cookie_rol03',
        ROL04: 'token=cookie_rol04',
      });
      expect(setup.fixtures).toEqual({
        entrepreneurId: 202,
        projectId: 303,
        announcementId: 404,
      });

      const cleanAudit = await runAudit({
        baseUrl: 'http://audit.local',
        targetWhatsapp: '+526692345678',
        databaseUrl: null,
        fetchImpl: cleanFetch,
      });
      expect(cleanAudit.violations).toBe(0);
      expect(cleanAudit.results).toHaveLength(15);

      const leakyFetch = createFetchStub({ injectLeakOnAdmin: true });
      const leakyAudit = await runAudit({
        baseUrl: 'http://audit.local',
        targetWhatsapp: '+526692345678',
        databaseUrl: null,
        fetchImpl: leakyFetch,
      });
      expect(leakyAudit.violations).toBe(1);
    } finally {
      process.env.ADMIN_MATRICULA = prevAdminMat;
      process.env.ADMIN_DEFAULT_PASSWORD = prevAdminPass;
      logSpy.mockRestore();
      errSpy.mockRestore();
    }
  });
});
