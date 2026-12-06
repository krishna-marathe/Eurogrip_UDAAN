import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Home,
  LogOut,
  QrCode,
  User,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/AuthContext';
import { DemoBanner } from '../components/StateViews';
import { NotificationBell } from '../components/ui/NotificationBell';
import { OfflineStatusBanner } from '../components/ui/OfflineStatusBanner';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  return (
    <select
      aria-label="Language selector"
      value={i18n.language}
      onChange={(e) => i18n.changeLanguage(e.target.value)}
      className="min-h-[44px] rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-brand-charcoal"
    >
      <option value="en">EN</option>
      <option value="hi">हिन्दी</option>
      <option value="mr">मराठी</option>
    </select>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen flex flex-col bg-brand-surface">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 min-h-[64px] py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2 font-bold text-lg">
              <span className="inline-block w-3 h-3 rounded-sm bg-brand-orange" />
              <span className="text-brand-charcoal">{t('appName')}</span>
            </Link>
            <nav className="hidden sm:flex items-center gap-4 text-sm font-medium text-brand-charcoal">
              <a href="/#about" className="hover:text-brand-orange">
                {t('nav.aboutUdaan')}
              </a>
              <a href="/#benefits" className="hover:text-brand-orange">
                {t('nav.benefits')}
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <Link
              to="/login"
              className="min-h-[44px] inline-flex items-center px-3.5 rounded-md border border-gray-300 bg-white text-brand-charcoal text-sm font-semibold hover:bg-gray-50"
            >
              {t('signIn')}
            </Link>
            <Link
              to="/register"
              className="min-h-[44px] inline-flex items-center px-4 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
            >
              {t('nav.joinUdaan')}
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-white border-t border-gray-200 py-5 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-gray-500">
          <p>{t('footerDisclosure')}</p>
          <p className="font-medium text-brand-charcoal">
            {t('landing.tagline')}
          </p>
        </div>
      </footer>
    </div>
  );
}

export function MobileMechanicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { to: '/m', label: t('nav.home'), icon: Home },
    { to: '/m/tools', label: t('nav.support'), icon: Wrench },
    { to: '/m/refer', label: t('nav.refer'), icon: QrCode },
    { to: '/m/passport', label: t('nav.growth'), icon: Award },
    { to: '/m/profile', label: t('nav.profile'), icon: User },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-brand-surface pb-[calc(env(safe-area-inset-bottom)+5.5rem)]">
      <DemoBanner />
      <OfflineStatusBanner />
      <header className="bg-white border-b border-gray-200 px-4 h-14 flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-500">Mechanic Portal</p>
          <p className="text-sm font-semibold text-brand-charcoal truncate max-w-[160px]">
            {user?.displayName}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <NotificationBell />
          <LanguageSwitcher />
          <button
            type="button"
            onClick={handleLogout}
            aria-label={t('signOut')}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-gray-200 text-brand-charcoal hover:bg-gray-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>
      <main className="flex-1 max-w-xl w-full mx-auto p-4">{children}</main>
      <nav
        aria-label="Mechanic bottom navigation"
        className="fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 flex justify-around z-20"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`min-h-[56px] flex-1 flex flex-col items-center justify-center text-xs font-medium ${
                active ? 'text-brand-orange' : 'text-gray-600'
              }`}
            >
              <Icon className="h-5 w-5 mb-0.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export interface SidebarNavItem {
  to: string;
  label: string;
}

export function DesktopPortalLayout({
  portalTitle,
  navItems = [],
  children,
}: {
  portalTitle: string;
  navItems?: SidebarNavItem[];
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-brand-surface">
      <DemoBanner />
      <OfflineStatusBanner />
      <div className="flex-1 flex">
        <aside className="w-64 bg-brand-charcoal text-white hidden md:flex flex-col">
          <div className="p-5 border-b border-gray-700">
            <div className="flex items-center gap-2 font-bold text-base">
              <span className="inline-block w-3 h-3 rounded-sm bg-brand-orange" />
              <span>{t('appName')}</span>
            </div>
            <p className="text-xs text-gray-300 mt-1">{portalTitle}</p>
          </div>
          <nav className="flex-1 p-4 space-y-1 text-sm">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`block px-3 py-2.5 rounded-md font-medium ${
                    active
                      ? 'bg-brand-orange text-white'
                      : 'text-gray-200 hover:bg-gray-700'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="p-4 border-t border-gray-700 space-y-2">
            <p className="text-xs text-gray-300 truncate">{user?.displayName}</p>
            <Link
              to="/account"
              className="w-full min-h-[40px] inline-flex items-center justify-center rounded-md border border-gray-600 text-gray-200 hover:bg-gray-700 text-xs font-medium px-3"
            >
              {t('nav.account')}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md bg-gray-700 hover:bg-gray-600 text-xs font-medium px-3"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('signOut')}</span>
            </button>
          </div>
        </aside>
        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-gray-200 px-4 md:px-6 h-16 flex items-center justify-between">
            <h1 className="text-lg font-semibold text-brand-charcoal truncate">
              {portalTitle}
            </h1>
            <div className="flex items-center gap-3">
              <NotificationBell />
              <LanguageSwitcher />
              <button
                type="button"
                onClick={handleLogout}
                className="md:hidden min-h-[44px] px-3 rounded-md border border-gray-300 text-xs font-medium"
              >
                {t('signOut')}
              </button>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
