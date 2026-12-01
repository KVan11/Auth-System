import type { BasicInformation, BasicInformationItem } from '../types/medicine';
import { InvalidMedicineResponse, protectedGet } from './medicineApi';

// Gọi API thông tin cơ bản của người tham gia

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isStringOrNull = (value: unknown) => value === null || typeof value === 'string';

const isItem = (value: unknown): value is BasicInformationItem => isObject(value) && isStringOrNull(value.ten);

// Chỉ giữ các trường đã duyệt
const toItem = ({ ten }: BasicInformationItem): BasicInformationItem => ({ ten });

const basicInformationApi = {
  get: async (subjectRef: string, signal?: AbortSignal): Promise<BasicInformation> => {
    const res = await protectedGet(`/subjects/${encodeURIComponent(subjectRef)}/basic-information`, signal);
    const data = res.data;

    // Phải đúng người đã yêu cầu
    if (!isObject(data) || data.subjectRef !== subjectRef || !isStringOrNull(data.ptid)) {
      throw new InvalidMedicineResponse();
    }
    const items = data.items;
    if (!Array.isArray(items) || !items.every(isItem)) {
      throw new InvalidMedicineResponse();
    }

    return { subjectRef, ptid: data.ptid as string | null, items: items.map(toItem) };
  },
};

export default basicInformationApi;
