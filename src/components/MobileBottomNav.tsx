import React, { useEffect, useRef, useState } from 'react';
import { Home, LayoutGrid, Package, Ruler } from 'lucide-react';
import type { SiteContent } from '../types/store';
import { hasVisibleText } from '../utils/storeLogic';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface MobileBottomNavProps {
  currentView: 'store' | 'collection' | 'sizing';
  siteContent: SiteContent;
  isSuppressed?: boolean;
  onOpenTracker: () => void;
  onOpenCollectionPage: () => void;
  onOpenSizingPage: () => void;
  onBackHome: (sectionId?: string) => void;
}

const SCROLL_IDLE_DELAY_MS = 280;

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  siteContent,
  isSuppressed = false,
  onOpenTracker,
  onOpenCollectionPage,
  onOpenSizingPage,
  onBackHome,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const [isScrolling, setIsScrolling] = useState(false);
  const idleTimerRef = useRef<number | null>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;
      const moved = Math.abs(currentY - lastScrollYRef.current) > 2;
      lastScrollYRef.current = currentY;

      if (moved) {
        setIsScrolling(true);
      }

      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }

      idleTimerRef.current = window.setTimeout(() => {
        setIsScrolling(false);
        idleTimerRef.current = null;
      }, SCROLL_IDLE_DELAY_MS);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, []);

  const isVisible = !isSuppressed && (isEditMode || !isScrolling);

  const itemBaseClass =
    'relative flex flex-1 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-medium leading-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA]';

  const renderActiveBar = (active: boolean) =>
    active ? (
      <span
        aria-hidden="true"
        className="absolute top-0 h-[2px] w-7 rounded-full bg-gradient-to-r from-[#5848F2] via-[#A9A0FF] to-[#5848F2] shadow-[0_0_10px_rgba(142,130,250,0.85)]"
      />
    ) : null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <nav
        aria-label="Гар утасны үндсэн цэс"
        aria-hidden={!isVisible}
        className={`mx-auto flex max-w-[420px] items-stretch justify-around gap-0.5 rounded-2xl border border-[rgba(132,124,250,0.3)] bg-[#060616]/90 px-1.5 py-1 shadow-[0_14px_40px_rgba(2,2,12,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl transition-all duration-300 ease-out motion-reduce:transition-none ${
          isVisible
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-[calc(100%+1.5rem)] opacity-0'
        }`}
      >
        <button
          type="button"
          tabIndex={isVisible ? 0 : -1}
          onClick={() => {
            if (!isEditMode) onBackHome();
          }}
          aria-current={currentView === 'store' ? 'page' : undefined}
          className={`${itemBaseClass} ${
            currentView === 'store'
              ? 'text-white'
              : 'text-[#9B9BC2] active:text-white'
          }`}
        >
          {renderActiveBar(currentView === 'store')}
          <Home
            className={`h-[18px] w-[18px] shrink-0 ${
              currentView === 'store' ? 'text-[#A9A0FF]' : 'text-[#8484B0]'
            }`}
            strokeWidth={currentView === 'store' ? 2.2 : 1.75}
            aria-hidden="true"
          />
          <span className="max-w-full truncate">Нүүр</span>
        </button>

        {hasVisibleText(siteContent.navCollection) && (
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField('navCollection');
                return;
              }
              onOpenCollectionPage();
            }}
            aria-current={currentView === 'collection' ? 'page' : undefined}
            className={`${itemBaseClass} ${
              currentView === 'collection'
                ? 'text-white'
                : 'text-[#9B9BC2] active:text-white'
            }`}
          >
            {renderActiveBar(currentView === 'collection')}
            <LayoutGrid
              className={`h-[18px] w-[18px] shrink-0 ${
                currentView === 'collection' ? 'text-[#A9A0FF]' : 'text-[#8484B0]'
              }`}
              strokeWidth={currentView === 'collection' ? 2.2 : 1.75}
              aria-hidden="true"
            />
            <span className="max-w-full truncate">
              <EditableText field="navCollection" />
            </span>
          </button>
        )}

        {hasVisibleText(siteContent.navSizing) && (
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField('navSizing');
                return;
              }
              onOpenSizingPage();
            }}
            aria-current={currentView === 'sizing' ? 'page' : undefined}
            className={`${itemBaseClass} ${
              currentView === 'sizing'
                ? 'text-white'
                : 'text-[#9B9BC2] active:text-white'
            }`}
          >
            {renderActiveBar(currentView === 'sizing')}
            <Ruler
              className={`h-[18px] w-[18px] shrink-0 ${
                currentView === 'sizing' ? 'text-[#A9A0FF]' : 'text-[#8484B0]'
              }`}
              strokeWidth={currentView === 'sizing' ? 2.2 : 1.75}
              aria-hidden="true"
            />
            <span className="max-w-full truncate">
              <EditableText field="navSizing" />
            </span>
          </button>
        )}

        {hasVisibleText(siteContent.navTracker) && (
          <button
            type="button"
            tabIndex={isVisible ? 0 : -1}
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField('navTracker');
                return;
              }
              onOpenTracker();
            }}
            className={`${itemBaseClass} text-[#9B9BC2] active:text-white`}
          >
            <Package
              className="h-[18px] w-[18px] shrink-0 text-[#8484B0]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="max-w-full truncate">
              <EditableText field="navTracker" />
            </span>
          </button>
        )}
      </nav>
    </div>
  );
};
