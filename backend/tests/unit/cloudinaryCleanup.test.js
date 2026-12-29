const { v2: cloudinary } = require('cloudinary');

jest.mock('../../src/db', () => ({
  query: jest.fn(),
  getPool: jest.fn(),
}));

const db = require('../../src/db');
const storageService = require('../../src/services/storageService');
const {
  createProject,
  updateProject,
  deleteProject,
} = require('../../src/controllers/projectController');
const { updateProfile } = require('../../src/controllers/authController');

const TINY_PNG_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR42mP8/5+hHgAHggJ/PX3yvQAAAABJRU5ErkJggg==';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
  };
  res.status = jest.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((payload) => {
    res.body = payload;
    return res;
  });
  res.set = jest.fn((key, val) => {
    res.headers[key] = val;
    return res;
  });
  return res;
}

describe('storageService.deleteManyFromCloudinary', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalMock = process.env.CLOUDINARY_MOCK;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    process.env.CLOUDINARY_MOCK = originalMock;
    jest.restoreAllMocks();
  });

  it('deduplica IDs, ignora valores vacíos y continúa si una destrucción individual falla', async () => {
    process.env.NODE_ENV = 'development';
    process.env.CLOUDINARY_MOCK = 'false';

    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const destroySpy = jest.spyOn(cloudinary.uploader, 'destroy')
      .mockResolvedValueOnce({ result: 'ok' })
      .mockRejectedValueOnce(new Error('Cloudinary timeout'))
      .mockResolvedValueOnce({ result: 'ok' });

    const outcome = await storageService.deleteManyFromCloudinary([
      'mural_lince/logo_1',
      null,
      '',
      '  mural_lince/logo_1  ',
      'mural_lince/ann_fail',
      'mural_lince/ann_2',
      undefined,
    ]);

    expect(destroySpy).toHaveBeenCalledTimes(3);
    expect(outcome).toEqual({
      deleted: ['mural_lince/logo_1', 'mural_lince/ann_2'],
      failed: ['mural_lince/ann_fail'],
    });
    errorSpy.mockRestore();
  });

  it('retorna listas vacías cuando recibe un arreglo vacío o sin IDs válidos', async () => {
    await expect(storageService.deleteManyFromCloudinary([])).resolves.toEqual({
      deleted: [],
      failed: [],
    });
    await expect(storageService.deleteManyFromCloudinary([null, '   '])).resolves.toEqual({
      deleted: [],
      failed: [],
    });
  });
});

describe('Limpieza de imágenes huérfanas en controladores (Proyectos y Perfil)', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalMock = process.env.CLOUDINARY_MOCK;
  let destroySpy;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = 'development';
    process.env.CLOUDINARY_MOCK = 'false';
    destroySpy = jest.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    process.env.CLOUDINARY_MOCK = originalMock;
    jest.restoreAllMocks();
  });

  it('DELETE /projects/:id elimina en Cloudinary el logo del proyecto y las imágenes de sus anuncios', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 15, logo_id: 'mural_lince/proj_logo_15' }] })
      .mockResolvedValueOnce({
        rows: [
          { cloudinary_id: 'mural_lince/ann_101' },
          { cloudinary_id: 'mural_lince/ann_102' },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ id: 15, logo_id: 'mural_lince/proj_logo_15' }] });

    const req = { params: { id: '15' }, user: { id: 7 } };
    const res = createMockRes();

    await deleteProject(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Proyecto eliminado' });
    expect(destroySpy).toHaveBeenCalledTimes(3);
    expect(destroySpy.mock.calls.map((call) => call[0])).toEqual([
      'mural_lince/proj_logo_15',
      'mural_lince/ann_101',
      'mural_lince/ann_102',
    ]);
  });

  it('PATCH /projects/:id destruye el logo anterior tras reemplazarlo y no sube nada si el proyecto no existe', async () => {
    const uploadSpy = jest.spyOn(cloudinary.uploader, 'upload').mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/demo/image/upload/new_logo.png',
      public_id: 'mural_lince/new_logo',
    });

    // Caso 1: Proyecto inexistente -> 404 sin subir imagen huérfana
    db.query.mockResolvedValueOnce({ rows: [] });
    const resNotFound = createMockRes();
    await updateProject(
      { params: { id: '999' }, user: { id: 7 }, body: { logo_base64: TINY_PNG_BASE64 } },
      resNotFound,
    );
    expect(resNotFound.statusCode).toBe(404);
    expect(uploadSpy).not.toHaveBeenCalled();

    // Caso 2: Proyecto existente con logo previo -> sube nuevo, actualiza BD y borra el anterior
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 15, logo_id: 'mural_lince/old_logo' }] })
      .mockResolvedValueOnce({
        rows: [{
          id: 15,
          name: 'Café Lince',
          logo_url: 'https://res.cloudinary.com/demo/image/upload/new_logo.png',
          status: 'active',
        }],
      });

    const resOk = createMockRes();
    await updateProject(
      {
        params: { id: '15' },
        user: { id: 7 },
        body: { name: 'Café Lince', logo_base64: TINY_PNG_BASE64 },
      },
      resOk,
    );

    expect(resOk.statusCode).toBe(200);
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(destroySpy).toHaveBeenCalledWith('mural_lince/old_logo', {
      resource_type: 'image',
      invalidate: true,
    });
  });

  it('POST /projects limpia el logo recién subido si falla el INSERT en PostgreSQL', async () => {
    jest.spyOn(cloudinary.uploader, 'upload').mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/demo/image/upload/orphan_logo.png',
      public_id: 'mural_lince/orphan_logo',
    });

    db.query
      .mockResolvedValueOnce({ rows: [{ cnt: '1' }] })
      .mockRejectedValueOnce(new Error('DB insert failure'));

    const res = createMockRes();
    await createProject(
      {
        user: { id: 7 },
        body: { name: 'Proyecto Fallido', logo_base64: TINY_PNG_BASE64 },
      },
      res,
    );

    expect(res.statusCode).toBe(500);
    expect(destroySpy).toHaveBeenCalledWith('mural_lince/orphan_logo', {
      resource_type: 'image',
      invalidate: true,
    });
  });

  it('PATCH /auth/profile elimina la foto de perfil anterior cuando se sube un nuevo avatar', async () => {
    jest.spyOn(cloudinary.uploader, 'upload').mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/demo/image/upload/new_avatar.png',
      public_id: 'mural_lince/new_avatar',
    });

    db.query
      .mockResolvedValueOnce({ rows: [{ profile_photo_id: 'mural_lince/old_avatar' }] })
      .mockResolvedValueOnce({
        rows: [{ user_id: 7, profile_photo_id: 'mural_lince/new_avatar' }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 7, matricula: '22050544', role: 'entrepreneur' }],
      });

    const res = createMockRes();
    await updateProfile(
      {
        user: { id: 7 },
        body: { display_name: 'Lince Emprendedor', profile_photo_base64: TINY_PNG_BASE64 },
      },
      res,
    );

    expect(res.statusCode).toBe(200);
    expect(destroySpy).toHaveBeenCalledWith('mural_lince/old_avatar', {
      resource_type: 'image',
      invalidate: true,
    });
  });
});
