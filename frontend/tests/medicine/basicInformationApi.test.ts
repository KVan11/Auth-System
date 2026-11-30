import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import basicInformationApi from '../../src/api/basicInformationApi';
import { InvalidMedicineResponse, medicineClient } from '../../src/api/medicineApi';

// Test client thông tin cơ bản
vi.mock('../../src/api/axiosClient', () => ({
  default: {},
  refreshAccessToken: vi.fn(),
  redirectToLogin: vi.fn(),
}));

const requests: InternalAxiosRequestConfig[] = [];
let reply: { status: number; data?: unknown };

medicineClient.defaults.adapter = async (config) => {
  requests.push(config);
  const response: AxiosResponse = { status: reply.status, data: reply.data, statusText: '', headers: {}, config };
  if (reply.status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_RESPONSE, config, {}, response);
  return response;
};

const ROW = { ten: 'Nguyễn Văn A' };

const failureOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected failure');
    },
    (error: unknown) => error
  );

beforeEach(() => {
  requests.length = 0;
  localStorage.clear();
});

describe('basicInformationApi.get', () => {
  it('requests the subject with the access token and keeps only approved fields', async () => {
    localStorage.setItem('token', 'access-1');
    reply = { status: 200, data: { subjectRef: '20', ptid: '1000001A', items: [{ ...ROW, dienThoai: '0900000001' }] } };

    const result = await basicInformationApi.get('20');

    expect(requests[0]!.url).toBe('/subjects/20/basic-information');
    expect(requests[0]!.headers.Authorization).toBe('Bearer access-1');
    expect(result).toEqual({ subjectRef: '20', ptid: '1000001A', items: [ROW] });
  });

  it('accepts an empty list and null values', async () => {
    reply = { status: 200, data: { subjectRef: '20', ptid: null, items: [{ ten: null }] } };

    expect(await basicInformationApi.get('20')).toEqual({ subjectRef: '20', ptid: null, items: [{ ten: null }] });

    reply = { status: 200, data: { subjectRef: '20', ptid: '1000001A', items: [] } };
    expect((await basicInformationApi.get('20')).items).toEqual([]);
  });

  it.each([
    ['another subject', { subjectRef: '21', ptid: '1000001A', items: [ROW] }],
    ['items missing', { subjectRef: '20', ptid: '1000001A' }],
    ['a wrong field type', { subjectRef: '20', ptid: '1000001A', items: [{ ten: 123 }] }],
  ])('rejects a reply with %s', async (_case, data) => {
    reply = { status: 200, data };

    expect(await failureOf(basicInformationApi.get('20'))).toBeInstanceOf(InvalidMedicineResponse);
  });

  it('passes server errors through', async () => {
    reply = { status: 503, data: { error: { code: 'MEDICINE_DB_UNAVAILABLE', message: 'x' } } };

    expect(await failureOf(basicInformationApi.get('20'))).toBeInstanceOf(AxiosError);
  });
});
