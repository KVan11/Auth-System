// SQL lấy thông tin cơ bản từ bảng DEM-02a (form frmDEM02a).

import type { Queryable } from '../../db.js';
import { databaseUnavailable } from '../../errors.js';

export interface BasicInformationRow {
  ten: string | null;
}

export interface BasicInformationRepository {
  listByPtid(ptid: string): Promise<BasicInformationRow[]>;
}

// PTID không có ràng buộc duy nhất: trả mọi dòng, không gộp
const LIST_BY_PTID = `
  SELECT "Ten" AS ten
  FROM "DEM-02a"
  WHERE "PTID" = $1
  ORDER BY "ID"`;

export const createBasicInformationRepository = (db: Queryable): BasicInformationRepository => ({
  async listByPtid(ptid) {
    try {
      const result = await db.query(LIST_BY_PTID, [ptid]);
      return result.rows as BasicInformationRow[];
    } catch (error) {
      throw databaseUnavailable(error);
    }
  },
});
