import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import basicInformationApi from '../../src/api/basicInformationApi';
import searchApi from '../../src/api/searchApi';
import SubjectOverview from '../../src/pages/medicine/SubjectOverview';
import type { BasicInformationItem, SubjectOverview as Overview } from '../../src/types/medicine';

// Test trang chi tiết người tham gia
vi.mock('../../src/api/searchApi', () => ({ default: { listSubjects: vi.fn(), getSubject: vi.fn() } }));
vi.mock('../../src/api/basicInformationApi', () => ({ default: { get: vi.fn() } }));
const getSubject = vi.mocked(searchApi.getSubject);
const getBasicInformation = vi.mocked(basicInformationApi.get);

const ROW: BasicInformationItem = { ten: 'Nguyễn Văn A' };

const httpError = (status: number, code: string, message: string) => {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code, message } }, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const withItems = (items: BasicInformationItem[]) =>
  getBasicInformation.mockImplementation(async (subjectRef) => ({ subjectRef, ptid: '1000001A', items }));

// Giá trị hiển thị bên cạnh một nhãn
const valueOf = (label: string) => screen.getByText(label).nextElementSibling;

// Liên kết để đổi người trong test
const renderOverview = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/medicine/subjects/21">sang 21</Link>
      <Link to="/medicine/subjects/20">sang 20</Link>
      <Routes>
        <Route path="/medicine/subjects/:subjectRef" element={<SubjectOverview />} />
        <Route path="/medicine/subjects" element={<p>Trang danh sách</p>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  getSubject.mockReset();
  getBasicInformation.mockReset();
  withItems([ROW]);
});

describe('SubjectOverview', () => {
  it('shows only PTID and name of the subject in the address', async () => {
    getSubject.mockResolvedValue({ subjectRef: '20', ptid: '1000001A' });

    renderOverview('/medicine/subjects/20');

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải thông tin người tham gia');
    expect(await screen.findByTestId('selected-ptid')).toHaveTextContent('1000001A');
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument();
    // Đã bỏ số điện thoại và địa chỉ
    expect(screen.queryByText(/Số điện thoại|Địa chỉ/)).not.toBeInTheDocument();
    expect(getSubject).toHaveBeenCalledWith('20', expect.any(AbortSignal));
    expect(getBasicInformation).toHaveBeenCalledWith('20', expect.any(AbortSignal));
    expect(screen.getByRole('heading', { name: 'Thông tin người tham gia' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất lịch hẹn (Excel)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Quay lại danh sách' })).toHaveAttribute('href', '/medicine/subjects');
  });

  it('shows a dash for a missing name and for a missing PTID', async () => {
    getSubject.mockResolvedValue({ subjectRef: '26', ptid: null });
    withItems([{ ten: null }]);

    renderOverview('/medicine/subjects/26');

    expect(await screen.findByTestId('selected-ptid')).toHaveTextContent('—');
    await screen.findByText('Họ tên');
    expect(valueOf('Họ tên')).toHaveTextContent('—');
  });

  it('says "no information yet" (not an error) when there is no row', async () => {
    getSubject.mockResolvedValue({ subjectRef: '20', ptid: '1000001A' });
    withItems([]);

    renderOverview('/medicine/subjects/20');

    expect(await screen.findByText(/Chưa có thông tin cư trú/)).toBeInTheDocument();
    expect(screen.queryByText('Họ tên')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows every row of a repeated PTID separately', async () => {
    getSubject.mockResolvedValue({ subjectRef: '20', ptid: '1000001A' });
    withItems([ROW, { ten: 'Nguyễn Văn B' }]);

    renderOverview('/medicine/subjects/20');

    expect(await screen.findByText(/có 2 dòng thông tin cư trú/)).toBeInTheDocument();
    expect(within(screen.getByLabelText('Dòng 1')).getByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Dòng 2')).getByText('Nguyễn Văn B')).toBeInTheDocument();
  });

  it('shows a basic-information failure and retries it', async () => {
    getSubject.mockResolvedValue({ subjectRef: '20', ptid: '1000001A' });
    getBasicInformation.mockRejectedValueOnce(httpError(503, 'MEDICINE_DB_UNAVAILABLE', 'Không kết nối được cơ sở dữ liệu Medicine.'));

    renderOverview('/medicine/subjects/20');

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    expect(screen.queryByText(/Chưa có thông tin cư trú/)).not.toBeInTheDocument();
    // PTID vẫn hiện
    expect(screen.getByTestId('selected-ptid')).toHaveTextContent('1000001A');

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(getBasicInformation).toHaveBeenCalledTimes(2);
  });

  it('explains denied basic information', async () => {
    getSubject.mockResolvedValue({ subjectRef: '20', ptid: '1000001A' });
    getBasicInformation.mockRejectedValue(httpError(403, 'MEDICINE_FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.'));

    renderOverview('/medicine/subjects/20');

    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền xem thông tin cơ bản');
  });

  it('reports "not found" for a missing, out-of-scope or malformed reference', async () => {
    getSubject.mockRejectedValue(httpError(404, 'MEDICINE_SUBJECT_NOT_FOUND', 'Không tìm thấy bệnh nhân.'));

    renderOverview('/medicine/subjects/abc');

    expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy người tham gia.');
    expect(screen.queryByTestId('selected-ptid')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xuất lịch hẹn (Excel)' })).not.toBeInTheDocument();
    expect(getBasicInformation).not.toHaveBeenCalled();
  });

  it('explains denied access', async () => {
    getSubject.mockRejectedValue(httpError(403, 'MEDICINE_FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.'));

    renderOverview('/medicine/subjects/20');

    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền xem người tham gia này');
  });

  it('shows a failure distinct from "not found" and retries', async () => {
    getSubject.mockRejectedValueOnce(httpError(503, 'MEDICINE_DB_UNAVAILABLE', 'Không kết nối được cơ sở dữ liệu Medicine.'));
    getSubject.mockResolvedValueOnce({ subjectRef: '20', ptid: '1000001A' });

    renderOverview('/medicine/subjects/20');

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    expect(screen.queryByText('Không tìm thấy người tham gia.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByTestId('selected-ptid')).toHaveTextContent('1000001A');
    expect(getSubject).toHaveBeenCalledTimes(2);
  });

  it('clears the previous subject at once, cancels its request and ignores its late answer', async () => {
    const first = deferred<Overview>();
    const second = deferred<Overview>();
    getSubject.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    renderOverview('/medicine/subjects/20');
    const firstSignal = getSubject.mock.calls[0]![1]!;

    fireEvent.click(screen.getByRole('link', { name: 'sang 21' }));

    expect(firstSignal.aborted).toBe(true);
    expect(getSubject).toHaveBeenLastCalledWith('21', expect.any(AbortSignal));

    // Phản hồi muộn của người cũ bị bỏ qua
    await act(async () => first.resolve({ subjectRef: '20', ptid: '1000001A' }));
    expect(screen.queryByTestId('selected-ptid')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải thông tin người tham gia');

    await act(async () => second.resolve({ subjectRef: '21', ptid: '1000002B' }));
    expect(screen.getByTestId('selected-ptid')).toHaveTextContent('1000002B');
  });

  it('cancels the old basic-information request when another subject is opened', async () => {
    getSubject.mockImplementation(async (subjectRef) => ({ subjectRef, ptid: subjectRef === '20' ? '1000001A' : '1000002B' }));
    getBasicInformation.mockReturnValueOnce(new Promise(() => {}));

    renderOverview('/medicine/subjects/20');
    await screen.findByTestId('selected-ptid');
    const firstSignal = getBasicInformation.mock.calls[0]![1]!;

    fireEvent.click(screen.getByRole('link', { name: 'sang 21' }));

    expect(firstSignal.aborted).toBe(true);
    expect(await screen.findByTestId('selected-ptid')).toHaveTextContent('1000002B');
    expect(getBasicInformation).toHaveBeenLastCalledWith('21', expect.any(AbortSignal));
  });

  it('hides the loaded subject as soon as another one is selected', async () => {
    getSubject.mockResolvedValueOnce({ subjectRef: '20', ptid: '1000001A' });
    getSubject.mockReturnValueOnce(new Promise(() => {}));

    renderOverview('/medicine/subjects/20');
    expect(await screen.findByTestId('selected-ptid')).toHaveTextContent('1000001A');

    fireEvent.click(screen.getByRole('link', { name: 'sang 21' }));

    expect(screen.queryByText('1000001A')).not.toBeInTheDocument();
    expect(screen.queryByText('Nguyễn Văn A')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải thông tin người tham gia');
  });

  it('asks Medicine again when returning to a subject instead of reusing earlier data', async () => {
    getSubject.mockImplementation(async (subjectRef) => ({ subjectRef, ptid: subjectRef === '20' ? '1000001A' : '1000002B' }));

    renderOverview('/medicine/subjects/20');
    await screen.findByText('1000001A');
    fireEvent.click(screen.getByRole('link', { name: 'sang 21' }));
    await screen.findByText('1000002B');
    fireEvent.click(screen.getByRole('link', { name: 'sang 20' }));
    await screen.findByText('1000001A');

    expect(getSubject.mock.calls.map(([ref]) => ref)).toEqual(['20', '21', '20']);
  });
});
