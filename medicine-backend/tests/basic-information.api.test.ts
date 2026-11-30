import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createJwtIdentityVerifier } from '../src/auth/identity.js';
import { subjectNotFound } from '../src/errors.js';
import { createBasicInformationRepository } from '../src/modules/basic-information/repository.js';
import type { SearchService } from '../src/modules/search/types.js';

// Test API thông tin cơ bản, chỉ ADMIN

const SECRET = 'shared-test-secret';
const PATH = '/api/medicine/subjects/20/basic-information';
const SECRETS = /medicine_user|S3cret|db\.internal|28P01|ECONNREFUSED|password|SELECT|DEM-02a/i;
const tokenFor = (role: string) => `Bearer ${jwt.sign({ userId: 7, role, permissions: [] }, SECRET, { expiresIn: '15m' })}`;
const ADMIN = tokenFor('ADMIN');

const ROW = { ten: 'Nguyễn Văn A' };

let search: { listSubjects: ReturnType<typeof vi.fn>; getSubject: ReturnType<typeof vi.fn> };
let pool: { query: ReturnType<typeof vi.fn> };

const buildApp = () =>
  createApp({
    checkDatabase: async () => {},
    verifyIdentity: createJwtIdentityVerifier(SECRET),
    frontendOrigin: 'http://localhost:5173',
    search: search as unknown as SearchService,
    basicInformation: createBasicInformationRepository(pool),
    visitSchedule: async () => {
      throw new Error('not used');
    },
  });

beforeEach(() => {
  search = {
    listSubjects: vi.fn(),
    getSubject: vi.fn(async (subjectRef: string) => ({ subjectRef, ptid: '1000001A' })),
  };
  pool = { query: vi.fn(async (..._args: unknown[]) => ({ rows: [ROW] })) };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/medicine/subjects/:subjectRef/basic-information', () => {
  it('returns the name of the selected subject', async () => {
    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({ subjectRef: '20', ptid: '1000001A', items: [ROW] });
  });

  it('looks up the PTID on the server and passes it to one fixed query as a parameter', async () => {
    await request(buildApp()).get(`${PATH}?ptid=9999999Z`).set('Authorization', ADMIN);

    expect(search.getSubject).toHaveBeenCalledWith('20');
    expect(pool.query).toHaveBeenCalledTimes(1);
    const [sql, params] = pool.query.mock.calls[0]!;
    expect(sql).toContain('FROM "DEM-02a"');
    // Không lấy số điện thoại, địa chỉ
    expect(sql).not.toMatch(/DienThoai|DiaChi/);
    expect(sql).toContain('"PTID" = $1');
    expect(params).toEqual(['1000001A']);
  });

  it('sends only the approved fields', async () => {
    pool.query.mockResolvedValue({ rows: [{ ...ROW, dienThoai: '0900000001', diaChi: 'Hà Nội', CMT: '012345678' }] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.items).toEqual([ROW]);
  });

  it('keeps several rows of one PTID separate and keeps null values', async () => {
    const second = { ten: null };
    pool.query.mockResolvedValue({ rows: [ROW, second] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.items).toEqual([ROW, second]);
  });

  it('answers an empty list (not an error) when the subject has no row', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });

  it('does not query when the subject has no PTID', async () => {
    search.getSubject.mockResolvedValue({ subjectRef: '20', ptid: null });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body).toEqual({ subjectRef: '20', ptid: null, items: [] });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown subject', async () => {
    search.getSubject.mockRejectedValue(subjectNotFound());

    const res = await request(buildApp()).get('/api/medicine/subjects/abc/basic-information').set('Authorization', ADMIN);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MEDICINE_SUBJECT_NOT_FOUND');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('answers 503 without leaking database details', async () => {
    pool.query.mockRejectedValue(Object.assign(new Error('password failed for medicine_user@db.internal'), { code: '28P01' }));

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('MEDICINE_DB_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toMatch(SECRETS);
  });

  it.each([
    ['no token', undefined, 401],
    ['a non-ADMIN user', tokenFor('USER'), 403],
  ])('refuses %s', async (_case, authorization, status) => {
    const req = request(buildApp()).get(PATH);
    const res = authorization ? await req.set('Authorization', authorization) : await req;

    expect(res.status).toBe(status);
    expect(search.getSubject).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });
});
