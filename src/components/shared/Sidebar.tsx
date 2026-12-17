import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, LogOut, Menu, X } from 'lucide-react';
import { classNames } from '@/lib/utils';
import { navigationGroups } from '@/config/navigation';

interface SidebarProps {
  desktopCollapsed: boolean;
  mobileOpen: boolean;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
}

/**
 * Floating glass navigation.
 * Desktop collapsed = slim icon rail with hover labels (the reference look).
 * Desktop expanded = wider glass column with labels. Mobile = slide-in drawer.
 */
export function Sidebar({ desktopCollapsed, mobileOpen, onToggleDesktop, onCloseMobile, onLogout }: SidebarProps) {
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const rail = desktopCollapsed;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        dir="rtl"
        className={classNames(
          'glass fixed z-40 flex flex-col',
          // Mobile drawer
          'right-3 top-3 bottom-3 w-72 rounded-[28px] transition-[translate,visibility] duration-300 ease-out motion-reduce:transition-none',
          // Closed on phones: also out of reach for keyboard and screen readers.
          mobileOpen ? 'translate-x-0' : 'translate-x-[110%] max-md:invisible',
          // Desktop: floating, vertically centred rail or column
          'md:translate-x-0 md:right-4 md:transition-[width,border-radius] md:duration-300',
          rail
            ? 'md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:max-h-[calc(100dvh-2rem)] md:w-[60px] md:rounded-full md:py-2'
            : 'md:top-4 md:bottom-4 md:w-60 md:rounded-[28px]',
        )}
        style={{ backgroundColor: 'var(--color-sidebar)' }}
        aria-label="التنقل الرئيسي"
      >
        <div className={classNames('flex items-center gap-3 px-4 pt-4 pb-3', rail && 'md:justify-center md:px-0 md:pt-1 md:pb-2')}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-text)] text-[13px] font-black text-[var(--color-bg)]">
            DZ
          </div>
          <div className={classNames('min-w-0 flex-1', rail && 'md:hidden')}>
            <p className="whitespace-nowrap text-[15px] font-bold text-[var(--color-text)]">DZ Commerce</p>
            <p className="text-[11px] text-[var(--color-sidebar-text)]">منصة ذكاء التجارة</p>
          </div>
          <button
            onClick={onCloseMobile}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-sidebar-text)] hover:bg-[var(--color-sidebar-hover)] hover:text-[var(--color-text)] md:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className={classNames('sidebar-scroll flex-1 overflow-y-auto px-3 pb-2', rail && 'md:px-[7px]')}>
          {navigationGroups.map((group, index) => (
            <div key={group.label} className={classNames(index > 0 && 'mt-3', rail && index > 0 && 'md:mt-2 md:border-t md:border-[var(--color-border)] md:pt-2')}>
              <p className={classNames('mb-1 px-3 text-[11px] font-semibold text-[var(--color-sidebar-text)]', rail && 'md:sr-only')}>
                {group.label}
              </p>
              <div className={classNames('space-y-1', rail && 'md:space-y-1.5')}>
                {group.items.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onCloseMobile}
                    aria-label={rail ? item.label : undefined}
                    className={({ isActive }) => classNames(
                      'group relative flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]',
                      isActive
                        ? 'bg-[var(--color-sidebar-hover)] text-[var(--color-sidebar-active)] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                        : 'text-[var(--color-sidebar-text)] hover:bg-[var(--color-sidebar-hover)] hover:text-[var(--color-text)]',
                      rail && 'md:mx-auto md:h-[46px] md:w-[46px] md:min-h-0 md:justify-center md:px-0',
                    )}
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0" />
                    <span className={classNames('truncate', rail && 'md:hidden')}>{item.label}</span>
                    {rail && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute right-full top-1/2 me-3 hidden -translate-y-1/2 whitespace-nowrap rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 md:block"
                      >
                        {item.label}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className={classNames('space-y-1 border-t border-[var(--color-border)] p-3', rail && 'md:px-[7px] md:pt-2 md:pb-1')}>
          <button
            onClick={onToggleDesktop}
            className={classNames(
              'hidden min-h-11 w-full items-center gap-3 rounded-full px-3 text-sm font-medium text-[var(--color-sidebar-text)] transition-colors hover:bg-[var(--color-sidebar-hover)] hover:text-[var(--color-text)] md:flex',
              rail && 'md:mx-auto md:h-[46px] md:w-[46px] md:min-h-0 md:justify-center md:px-0',
            )}
            aria-label={rail ? 'توسيع القائمة' : 'طي القائمة'}
            aria-expanded={!rail}
          >
            {rail ? <Menu className="h-[18px] w-[18px]" /> : <ChevronLeft className="h-[18px] w-[18px]" />}
            {!rail && <span>طي القائمة</span>}
          </button>
          <button
            onClick={onLogout}
            aria-label={rail ? 'تسجيل الخروج' : undefined}
            className={classNames(
              'flex min-h-11 w-full items-center gap-3 rounded-full px-3 text-sm font-medium text-[var(--color-sidebar-text)] transition-colors hover:bg-[var(--color-danger)]/15 hover:text-[var(--color-danger)]',
              rail && 'md:mx-auto md:h-[46px] md:w-[46px] md:min-h-0 md:justify-center md:px-0',
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            <span className={classNames(rail && 'md:hidden')}>تسجيل الخروج</span>
          </button>
        </div>
      </aside>
    </>
  );
}
