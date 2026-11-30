import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import authApi from '../../api/authApi';
import { clearAuthSession, getRefreshToken } from '../../api/authStorage';

// Tên hiển thị của người đang đăng nhập (chỉ để hiển thị, không dùng để phân quyền)
const displayName = () => {
  try {
    const user = JSON.parse(localStorage.getItem('user') ?? 'null') as { username?: unknown; email?: unknown } | null;
    if (typeof user?.username === 'string' && user.username) return user.username;
    if (typeof user?.email === 'string' && user.email) return user.email;
  } catch {
    // Dữ liệu hỏng: dùng tên mặc định
  }
  return 'Tài khoản';
};

// Menu tài khoản: Hồ sơ, Đăng xuất
const AccountMenu = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Đóng menu khi bấm ra ngoài hoặc nhấn Esc
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // Vẫn đăng xuất phía client kể cả khi server không phản hồi
    } finally {
      clearAuthSession();
      navigate('/login');
    }
  };

  const itemClass = 'block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="text-slate-600 hover:text-blue-600"
      >
        {displayName()} ▾
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-10 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          <Link to="/profile" role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
            Hồ sơ
          </Link>
          <button type="button" role="menuitem" onClick={logout} className={`${itemClass} text-red-600`}>
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
};

const navItemClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-lg px-3 py-2 ${isActive ? 'bg-blue-50 font-medium text-blue-600' : 'text-slate-600 hover:bg-slate-100'}`;

// Chỉ liệt kê chức năng đã có
const Sidebar = () => (
  <aside className="border-b border-slate-200 bg-white px-4 py-6 md:w-64 md:shrink-0 md:border-b-0 md:border-r">
    <nav aria-label="Điều hướng Medicine">
      <p className="px-3 py-2 font-semibold text-slate-900">Lâm sàng</p>
      {/* Lùi vào + đường kẻ trái: mục con của Lâm sàng */}
      <ul className="ml-4 mt-1 space-y-1 border-l border-slate-200 pl-3">
        <li>
          <NavLink to="/medicine/subjects" className={navItemClass}>
            Người tham gia
          </NavLink>
        </li>
      </ul>
    </nav>
  </aside>
);

// Breadcrumb + tiêu đề + mô tả của một trang
export const PageTitle = ({ section, title, description }: { section: string; title: string; description?: string }) => (
  <div className="mb-6">
    <p className="text-sm text-slate-500">
      {section} / {title}
    </p>
    <h1 className="mt-2 text-3xl font-bold text-slate-900">{title}</h1>
    {description && <p className="mt-2 text-slate-500">{description}</p>}
  </div>
);

const MedicineLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col bg-slate-50">
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-8 py-4 text-sm font-semibold">
      <Link to="/medicine" className="text-xl font-bold text-slate-900">
        Medicine
      </Link>
      <AccountMenu />
    </header>
    <div className="flex flex-1 flex-col md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 px-8 py-8">{children}</main>
    </div>
  </div>
);

export default MedicineLayout;
