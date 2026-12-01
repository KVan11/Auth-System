// GET /subjects/:subjectRef/basic-information: họ tên của một người tham gia.

import { Router } from 'express';
import { requireAccess } from '../../auth/access.js';
import type { VerifyIdentity } from '../../auth/identity.js';
import type { SearchService } from '../search/types.js';
import type { BasicInformationRepository } from './repository.js';

export const createBasicInformationRouter = ({
  verifyIdentity,
  search,
  repository,
}: {
  verifyIdentity: VerifyIdentity;
  search: SearchService;
  repository: BasicInformationRepository;
}) => {
  const router = Router();

  router.get(
    '/subjects/:subjectRef/basic-information',
    requireAccess(verifyIdentity, 'basicInformation.view'),
    async (req, res) => {
      // PTID lấy từ database, không nhận từ trình duyệt
      const { subjectRef } = req.params;
      const subject = await search.getSubject(typeof subjectRef === 'string' ? subjectRef : '');
      const rows = subject.ptid === null ? [] : await repository.listByPtid(subject.ptid);

      res.set('Cache-Control', 'no-store');
      res.json({
        subjectRef: subject.subjectRef,
        ptid: subject.ptid,
        // Chỉ gửi các trường đã duyệt
        items: rows.map(({ ten }) => ({ ten })),
      });
    }
  );

  return router;
};
