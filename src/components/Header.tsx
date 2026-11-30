import React from 'react';
import { ShoppingBag } from 'lucide-react';
import type { SiteContent } from '../types/store';
import { hasVisibleText } from '../utils/storeLogic';
import { ZyvesqueNavbarLogo } from './ChromeMotifs';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface HeaderProps {
  currentView: 'store' | 'collection' | 'sizing';
  cartCount: number;
  siteContent: SiteContent;
  onOpenCart: () => void;
  onOpenTracker: () => void;
  onOpenCollectionPage: () => void;
  onOpenSizingPage: () => void;
  onBackHome: (sectionId?: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  cartCount,
  siteContent,
  onOpenCart,
  onOpenTracker,
  onOpenCollectionPage,
  onOpenSizingPage,
  onBackHome,
}) => {
  const { isEditMode, selectField } = useVisualEditor();

  return (
    <header className="sticky top-0 z-40 border-b border-[rgba(132,124,250,0.2)] bg-[#040410]/78 backdrop-blur-xl">
      <div className="mx-auto grid h-16 max-w-[1080px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <a
          href="/"
          aria-label="Zyvesque Нүүр хуудас"
          onClick={(e) => {
            e.preventDefault();
            if (!isEditMode) onBackHome();
          }}
          className="inline-flex items-center justify-self-start whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF]"
        >
          <ZyvesqueNavbarLogo className="h-8 w-auto shrink-0 sm:h-11" />
        </a>

        <nav
          aria-label="Үндсэн цэс"
          className="flex items-center justify-center justify-self-center gap-3 text-xs font-medium text-[#A4A4C8] sm:gap-4 md:gap-4 md:text-sm"
        >
          {hasVisibleText(siteContent.navCollection) && (
            <button
              type="button"
              onClick={(e) => {
                if (isEditMode) {
                  e.preventDefault();
                  selectField('navCollection');
                  return;
                }
                onOpenCollectionPage();
              }}
              aria-current={currentView === 'collection' ? 'page' : undefined}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] ${
                currentView === 'collection'
                  ? 'text-[#FFFFFF] underline decoration-[#8E82FA] decoration-2 underline-offset-8'
                  : 'hover:text-[#FFFFFF]'
              }`}
            >
              <EditableText field="navCollection" />
            </button>
          )}
          {hasVisibleText(siteContent.navSizing) && (
            <button
              type="button"
              onClick={(e) => {
                if (isEditMode) {
                  e.preventDefault();
                  selectField('navSizing');
                  return;
                }
                onOpenSizingPage();
              }}
              aria-current={currentView === 'sizing' ? 'page' : undefined}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] ${
                currentView === 'sizing'
                  ? 'text-[#FFFFFF] underline decoration-[#8E82FA] decoration-2 underline-offset-8'
                  : 'hover:text-[#FFFFFF]'
              }`}
            >
              <EditableText field="navSizing" />
            </button>
          )}
          {hasVisibleText(siteContent.navTracker) && (
            <button
              type="button"
              onClick={(e) => {
                if (isEditMode) {
                  e.preventDefault();
                  selectField('navTracker');
                  return;
                }
                onOpenTracker();
              }}
              className="hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA]"
            >
              <EditableText field="navTracker" />
            </button>
          )}
        </nav>

        <div className="flex items-center justify-self-end shrink-0">
          <button
            type="button"
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField('navCartLabel');
                return;
              }
              onOpenCart();
            }}
            aria-label={`${siteContent.navCartLabel || 'Сагс'} нээх, ${cartCount} бараа`}
            className="relative inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] p-2.5 text-xs font-semibold tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF] md:px-4 md:py-2"
          >
            <ShoppingBag className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
            {hasVisibleText(siteContent.navCartLabel) && (
              <span className="hidden tabular-nums md:inline">
                <EditableText field="navCartLabel" /> ({cartCount})
              </span>
            )}
            {cartCount > 0 && (
              <span className="tabular-nums absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#04030D] px-1 text-[10px] font-bold text-[#EFE0F7] ring-1 ring-[#A9A0FF] md:hidden">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
