import { Component, useEffect, useState, type ReactNode } from 'react';
import { Navbar } from './components/Navbar';
import { DataProvider, useBackendData } from './context/DataContext';
import { PipelineProvider } from './context/PipelineContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { CameraPage } from './pages/CameraPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { FormListPage } from './pages/FormListPage';
import { FormPage } from './pages/FormPage';
import { HomePage } from './pages/HomePage';
import { HrPage } from './pages/HrPage';
import { InstitutionPage } from './pages/InstitutionPage';
import { MediaPage } from './pages/MediaPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ReviewPage } from './pages/ReviewPage';
import { NAV_ITEMS, type PageId } from './types';

const THEME_STORAGE_KEY = 'si26-theme';
const LAST_PAGE_KEY = 'si26_last_page_v1';

class PageErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-sm rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-900/60 dark:bg-slate-900">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Could not display this section
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-4 cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function isValidPageId(value: string): value is PageId {
  if (value === 'profile' || value === 'admin' || value === 'projects') {
    return true;
  }
  return NAV_ITEMS.some((item) => item.id === value);
}

function getPageFromHash(): PageId {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (hash && isValidPageId(hash)) {
    return hash;
  }
  try {
    const saved = localStorage.getItem(LAST_PAGE_KEY) ?? '';
    if (saved && isValidPageId(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'home';
}

function getInitialDark(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

function renderActivePage(
  page: PageId,
  onNavigate: (nextPage: PageId) => void,
  onSignedOut: () => void,
) {
  switch (page) {
    case 'home':
      return <HomePage onNavigate={onNavigate} />;
    case 'camera':
      return <CameraPage />;
    case 'documents':
      return <DocumentsPage />;
    case 'form':
      return <FormPage />;
    case 'institution':
      return <InstitutionPage />;
    case 'review':
      return <ReviewPage />;
    case 'hr':
      return <HrPage onNavigate={onNavigate} />;
    case 'form-list':
      return <FormListPage />;
    case 'media':
      return <MediaPage />;
    case 'profile':
      return <ProfilePage onSignedOut={onSignedOut} onNavigate={onNavigate} />;
    case 'admin':
      return <AdminPage onNavigate={onNavigate} />;
    case 'projects':
      return <ProjectsPage onNavigate={onNavigate} />;
  }
}

function AppShell({
  isDark,
  onToggleTheme,
}: {
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const { currentUser, isLoading, accounts } = useBackendData();
  const [activePage, setActivePage] = useState<PageId>(() => getPageFromHash());

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    try {
      localStorage.setItem(LAST_PAGE_KEY, page);
    } catch {
      // ignore storage errors
    }
    const nextHash = page === 'home' ? '#home' : `#${page}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  };

  if (!currentUser && isLoading && accounts.length === 0) {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center text-sm font-semibold text-slate-500 dark:text-slate-400">
        Loading workspace...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthPage
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onAuthenticated={() => handleNavigate('home')}
      />
    );
  }

  return (
    <div className="app-canvas flex min-h-screen flex-col text-slate-900 transition-colors duration-150 dark:text-slate-100">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
      />
      <main className="flex flex-1 flex-col">
        <PageErrorBoundary resetKey={activePage}>
          {renderActivePage(activePage, handleNavigate, () => handleNavigate('home'))}
        </PageErrorBoundary>
      </main>
    </div>
  );
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => getInitialDark());

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const handleToggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  return (
    <DataProvider>
      <PipelineProvider>
        <AppShell isDark={isDark} onToggleTheme={handleToggleTheme} />
      </PipelineProvider>
    </DataProvider>
  );
}
