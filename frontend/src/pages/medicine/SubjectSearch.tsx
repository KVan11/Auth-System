import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { describeMedicineError, isMedicineForbidden } from '../../api/medicineApi';
import searchApi from '../../api/searchApi';
import MedicineLayout, { PageTitle } from '../../components/medicine/MedicineLayout';
import type { SubjectCandidate } from '../../types/medicine';
import { applySubjectFilter, parseSubjectFilter } from './subjectFilter';

type ListState =
  | { kind: 'loading' }
  | { kind: 'loaded'; items: SubjectCandidate[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

const PTID_HINT =
  'PTID gồm 7 chữ số (chữ số đầu từ 1 đến 9) và 1 chữ cái in hoa, ví dụ 1234567A. Hãy nhập phần đầu của PTID.';

// Danh sách người tham gia
const SubjectSearch = () => {
  const navigate = useNavigate();
  const [list, setList] = useState<ListState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [filterText, setFilterText] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    searchApi.listSubjects(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setList({ kind: 'loaded', items });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setList(isMedicineForbidden(error) ? { kind: 'denied' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setList({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  const filter = parseSubjectFilter(filterText);

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Người tham gia" />

      {list.kind === 'loading' && (
        <p role="status" className="rounded-xl bg-white p-4 text-slate-600">
          Đang tải danh sách người tham gia…
        </p>
      )}

      {list.kind === 'denied' && (
        <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-800">
          Tài khoản của bạn không có quyền xem danh sách người tham gia.
        </p>
      )}

      {list.kind === 'failure' && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-xl bg-red-50 p-4 text-red-700">
          <span>{list.message}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      )}

      {list.kind === 'loaded' && list.items.length === 0 && (
        <p role="status" className="rounded-xl bg-white p-4 text-slate-600">
          Chưa có người tham gia nào.
        </p>
      )}

      {list.kind === 'loaded' && list.items.length > 0 && (
        <SubjectTable
          items={list.items}
          filterText={filterText}
          onFilterChange={setFilterText}
          visible={applySubjectFilter(list.items, filter)}
          filter={filter}
          onSelect={(subjectRef) => navigate(`/medicine/subjects/${subjectRef}`)}
        />
      )}
    </MedicineLayout>
  );
};

interface SubjectTableProps {
  items: SubjectCandidate[];
  visible: SubjectCandidate[];
  filterText: string;
  filter: ReturnType<typeof parseSubjectFilter>;
  onFilterChange: (value: string) => void;
  onSelect: (subjectRef: string) => void;
}

const SubjectTable = ({ items, visible, filterText, filter, onFilterChange, onSelect }: SubjectTableProps) => (
  <>
    <div className="mb-4">
      <label htmlFor="ptid-filter" className="mb-2 block font-semibold text-slate-900">
        Lọc theo PTID
      </label>
      <input
        id="ptid-filter"
        type="search"
        value={filterText}
        onChange={(event) => onFilterChange(event.target.value)}
        placeholder="Ví dụ: 1234567A"
        autoComplete="off"
        aria-describedby="ptid-filter-hint"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
      {filter.kind === 'invalid' && (
        <p id="ptid-filter-hint" role="status" className="mt-2 text-sm text-amber-700">
          {PTID_HINT}
        </p>
      )}
      {filter.kind === 'prefix' && visible.length === 0 && (
        <p id="ptid-filter-hint" role="status" className="mt-2 text-sm text-slate-500">
          Không có PTID nào bắt đầu bằng “{filter.prefix}”.
        </p>
      )}
    </div>

    {visible.length > 0 && (
      <>
        <table className="w-full text-left text-slate-800">
          <thead className="bg-white text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">PTID</th>
              <th scope="col" className="px-4 py-3 font-medium">Họ tên</th>
              <th scope="col" className="w-40 px-4 py-3 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 border-b border-slate-200">
            {visible.map((item, index) => (
              // subjectRef có thể trùng (một PTID nhiều dòng)
              <tr key={`${item.subjectRef}-${index}`}>
                {/* Giữ nguyên khoảng trắng của PTID */}
                <td className="whitespace-pre px-4 py-4">{item.ptid ?? '—'}</td>
                <td className="px-4 py-4">{item.ten ?? '—'}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onSelect(item.subjectRef)}
                    aria-label={`Xem ${item.ptid ?? 'người tham gia không có PTID'}`}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
                  >
                    Xem
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p role="status" className="mt-4 text-sm text-slate-500">
          Hiển thị {visible.length} / {items.length} người tham gia.
        </p>
      </>
    )}
  </>
);

export default SubjectSearch;
