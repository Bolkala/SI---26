import {
  ArrowLeft,
  FolderKanban,
  LogOut,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBackendData } from '../context/DataContext';
import { getRoleLabel, NAV_ITEMS, type PageId } from '../types';

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 'U';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function Navbar({
  activePage,
  onNavigate,
  isDark,
  onToggleTheme,
}: NavbarProps) {
  const {
    refreshAll,
    isLoading,
    currentUser,
    isImpersonating,
    returnToAdmin,
    logout,
  } = useBackendData();

  const [accountOpen, setAccountOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) {
      return;
    }
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountOpen]);

  const showNavBar = activePage !== 'home';
  const isProfileActive = activePage === 'profile';
  const isAdminActive = activePage === 'admin';
  const isProjectsActive = activePage === 'projects';
  const isAdmin = currentUser?.role === 'admin';
  const displayName = currentUser?.fullName || currentUser?.username || 'Account';

  const handleReturnToAdmin = () => {
    returnToAdmin();
    onNavigate('admin');
    setAccountOpen(false);
  };

  return (
    <div className="sticky top-0 z-20 w-full">
      <header className="w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md transition-colors duration-150 dark:border-slate-800/80 dark:bg-slate-900/85">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-current={isProfileActive ? 'page' : undefined}
            title="Open profile"
            className="group inline-flex min-w-0 shrink cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-lg py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <span
              aria-hidden="true"
              className={`plinth-3d inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-bold tracking-tight text-white transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0 ${
                isProfileActive
                  ? 'bg-gradient-to-br from-indigo-600 via-blue-700 to-teal-700'
                  : 'bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800'
              }`}
              style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.4)' }}
            >
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(displayName)
              )}
            </span>
            <span
              className={`max-w-[180px] truncate text-base font-bold tracking-tight transition-colors duration-150 sm:max-w-xs sm:text-lg ${
                isProfileActive
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-900 group-hover:text-blue-600 group-active:text-rose-600 dark:text-white dark:group-hover:text-blue-400 dark:group-active:text-rose-400'
              }`}
            >
              {displayName}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={isLoading}
              aria-label="Refresh data"
              title="Refresh data"
              className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-600 active:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700/80 dark:from-slate-800 dark:to-slate-900 dark:text-slate-200 dark:hover:border-blue-500/50 dark:hover:text-blue-400 dark:active:text-rose-400"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-600 active:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:border-slate-700/80 dark:from-slate-800 dark:to-slate-900 dark:text-slate-200 dark:hover:border-blue-500/50 dark:hover:text-blue-400 dark:active:text-rose-400"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                title="Account menu"
                className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-600 active:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:border-slate-700/80 dark:from-slate-800 dark:to-slate-900 dark:text-slate-200 dark:hover:border-blue-500/50 dark:hover:text-blue-400 dark:active:text-rose-400"
              >
                <User className="h-4 w-4" />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="card-3d-surface absolute right-0 mt-2.5 w-56 rounded-xl border border-slate-200/90 bg-white/95 p-1.5 backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/95"
                >
                  {currentUser && (
                    <div className="mb-1 border-b border-slate-200/80 px-3 py-2 dark:border-slate-800">
                      <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {currentUser.fullName}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {currentUser.username} · {getRoleLabel(currentUser.role)}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onNavigate('profile');
                      setAccountOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span>Profile</span>
                  </button>

                  {isImpersonating && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleReturnToAdmin}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-bold text-amber-700 transition-colors hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Back to Admin</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      logout();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-bold text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Dedicated action row below top bar: Admin / Back to Admin (left) & Project (right) */}
      <div className="w-full border-b border-slate-200/75 bg-white/75 backdrop-blur-md transition-colors duration-150 dark:border-slate-800/75 dark:bg-slate-900/70">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            {isImpersonating ? (
              <button
                type="button"
                onClick={handleReturnToAdmin}
                className="plinth-3d inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 px-3.5 text-xs font-bold text-white transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
                style={{ ['--tile-glow' as string]: 'rgba(217, 119, 6, 0.35)' }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Admin</span>
              </button>
            ) : isAdmin ? (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                aria-current={isAdminActive ? 'page' : undefined}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-xs font-bold transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                  isAdminActive
                    ? 'plinth-3d border-indigo-600 bg-gradient-to-r from-indigo-600 to-blue-700 text-white'
                    : 'header-btn-3d border-indigo-200 bg-gradient-to-b from-white to-indigo-50/80 text-indigo-700 hover:border-indigo-400 hover:text-indigo-800 active:text-rose-600 dark:border-indigo-500/40 dark:from-slate-800 dark:to-indigo-950/50 dark:text-indigo-300 dark:hover:border-indigo-400 dark:active:text-rose-400'
                }`}
                style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.35)' }}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin</span>
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('projects')}
            aria-current={isProjectsActive ? 'page' : undefined}
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-xs font-bold transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
              isProjectsActive
                ? 'plinth-3d border-blue-600 bg-gradient-to-r from-blue-600 to-teal-600 text-white'
                : 'header-btn-3d border-blue-200 bg-gradient-to-b from-white to-blue-50/80 text-blue-700 hover:border-blue-400 hover:text-blue-800 active:text-rose-600 dark:border-blue-500/40 dark:from-slate-800 dark:to-blue-950/50 dark:text-blue-300 dark:hover:border-blue-400 dark:active:text-rose-400'
            }`}
            style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.35)' }}
          >
            <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Project</span>
          </button>
        </div>
      </div>

      {showNavBar && (
        <nav
          aria-label="Primary"
          className="w-full border-b border-slate-200/80 bg-slate-50/90 shadow-[0_6px_18px_-14px_rgba(15,23,42,0.28)] backdrop-blur-md transition-colors duration-150 dark:border-slate-800/80 dark:bg-slate-900/80 dark:shadow-[0_8px_22px_-12px_rgba(0,0,0,0.7)]"
        >
          <div className="nav-scroll-hide mx-auto flex h-11 max-w-[1440px] items-stretch overflow-x-auto px-4 sm:px-6">
            <div className="flex items-stretch gap-5 sm:gap-7">
              {NAV_ITEMS.map((item) => {
                const isActive = item.id === activePage;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative inline-flex shrink-0 cursor-pointer items-center whitespace-nowrap px-1 text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-inset ${
                      isActive
                        ? 'text-blue-700 hover:text-blue-600 active:text-rose-600 dark:text-blue-400 dark:hover:text-sky-300 dark:active:text-rose-400'
                        : 'text-slate-700 hover:text-blue-600 active:text-rose-600 dark:text-slate-300 dark:hover:text-blue-400 dark:active:text-rose-400'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-[0_-2px_8px_rgba(37,99,235,0.45)] dark:from-blue-400 dark:to-indigo-400"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      )}
    </div>
  );
}
