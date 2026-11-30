import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import basicInformationApi from '../../api/basicInformationApi';
import { describeMedicineError, isMedicineForbidden } from '../../api/medicineApi';
import type { BasicInformationItem, SubjectOverview } from '../../types/medicine';

type State =
  | { kind: 'loading' }
  | { kind: 'loaded'; items: BasicInformationItem[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

const Row = ({ label, value, testId }: { label: string; value: string | null; testId?: string }) => (
  <>
    <dt className="text-slate-500">{label}</dt>
    <dd data-testid={testId} className="whitespace-pre-wrap wrap-break-word text-slate-900">
      {value ?? '—'}
    </dd>
  </>
);

// Thông tin cơ bản của người tham gia đang chọn
const BasicInformationCard = ({ subject }: { subject: SubjectOverview }) => {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    basicInformationApi.get(subject.subjectRef, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ kind: 'loaded', items: data.items });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState(isMedicineForbidden(error) ? { kind: 'denied' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [subject.subjectRef, attempt]);

  const retry = () => {
    setState({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  const grid = 'grid grid-cols-2 gap-x-6 gap-y-3';

  return (
    <section aria-labelledby="basic-info-heading" className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 id="basic-info-heading" className="mb-4 text-lg font-semibold text-slate-900">
        Thông tin người tham gia
      </h2>

      <dl className={grid}>
        <Row label="PTID" value={subject.ptid} testId="selected-ptid" />
      </dl>

      {state.kind === 'loading' && (
        <p role="status" className="mt-4 text-slate-500">
          Đang tải thông tin cơ bản…
        </p>
      )}

      {state.kind === 'loaded' && state.items.length === 0 && (
        <p role="status" className="mt-4 text-slate-500">
          Chưa có thông tin cư trú (DEM-02a) của người tham gia này.
        </p>
      )}

      {/* PTID trùng: hiện từng dòng, không gộp */}
      {state.kind === 'loaded' && state.items.length > 1 && (
        <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          PTID này có {state.items.length} dòng thông tin cư trú (DEM-02a). Hiển thị tất cả, không gộp.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.items.map((item, index) => (
          <dl key={index} aria-label={`Dòng ${index + 1}`} className={`${grid} mt-3`}>
            <Row label="Họ tên" value={item.ten} />
          </dl>
        ))}

      {state.kind === 'denied' && (
        <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-amber-800">
          Tài khoản của bạn không có quyền xem thông tin cơ bản.
        </p>
      )}

      {state.kind === 'failure' && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-4 rounded-lg bg-red-50 p-3 text-red-700">
          <span>{state.message}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      )}

      <Link
        to="/medicine/subjects"
        className="mt-6 inline-block rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
      >
        ← Quay lại danh sách
      </Link>
    </section>
  );
};

export default BasicInformationCard;
