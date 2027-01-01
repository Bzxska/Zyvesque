import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, LogOut, Package, Shield, ShoppingBag } from 'lucide-react';
import type { SiteContent } from '../types/store';
import { hasVisibleText } from '../utils/storeLogic';
import { ZyvesqueNavbarLogo } from './ChromeMotifs';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface HeaderProps {
  currentView: 'store' | 'collection' | 'sizing';
  cartCount: number;
  siteContent: SiteContent;
  user: User | null;
  isAdmin: boolean;
  onOpenCart: () => void;
  onOpenTracker: () => void;
  onOpenCollectionPage: () => void;
  onOpenSizingPage: () => void;
  onOpenAdmin: () => void;
  onBackHome: (sectionId?: string) => void;
  onSignInGoogle: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  cartCount,
  siteContent,
  user,
  isAdmin,
  onOpenCart,
  onOpenTracker,
  onOpenCollectionPage,
  onOpenSizingPage,
  onOpenAdmin,
  onBackHome,
  onSignInGoogle,
  onSignOut,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleLoginClick = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const userInitial = (user?.displayName || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-[rgba(132,124,250,0.2)] bg-[#040410]/88 backdrop-blur-md md:bg-[#040410]/78 md:backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1080px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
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
          className="hidden items-center justify-center justify-self-center gap-4 text-sm font-medium text-[#A4A4C8] md:flex"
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

        <div className="flex items-center gap-2 justify-self-end shrink-0">
          {user && isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Админ самбар нээх"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[rgba(132,124,250,0.38)] bg-[#141232]/90 px-2.5 text-xs font-medium text-[#D7D2FF] hover:border-[#A9A0FF] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF]"
            >
              <Shield className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
              <span className="hidden sm:inline">Админ</span>
            </button>
          )}
          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Бүртгэлийн цэс"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-[rgba(132,124,250,0.3)] bg-[#0E0E26]/85 px-2 text-xs font-medium text-[#F2F0FA] hover:border-[#A9A0FF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF]"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Хэрэглэгч'}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full object-cover ring-1 ring-[#8E82FA]/60"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#5848F2]/40 text-[11px] font-semibold text-[#EFE0F7] ring-1 ring-[#8E82FA]/60">
                    {userInitial}
                  </span>
                )}
                <span className="hidden max-w-[96px] truncate md:inline">
                  {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Бүртгэл'}
                </span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-[rgba(132,124,250,0.3)] bg-[#09081B]/95 p-1.5 shadow-[0_18px_48px_rgba(2,2,12,0.9)] backdrop-blur-xl"
                >
                  <div className="border-b border-[rgba(132,124,250,0.16)] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-[#F2F0FA]">
                      {user.displayName || 'Хэрэглэгч'}
                    </p>
                    {user.email && (
                      <p className="mt-0.5 truncate text-[11px] text-[#9B9BC2]">
                        {user.email}
                      </p>
                    )}
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenTracker();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#E2E0F5] hover:bg-[#8E82FA]/15 hover:text-white transition-colors cursor-pointer"
                    >
                      <Package className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                      <span>Миний захиалга</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenAdmin();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#E2E0F5] hover:bg-[#8E82FA]/15 hover:text-white transition-colors cursor-pointer"
                      >
                        <Shield className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                        <span>Админ самбар</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-[rgba(132,124,250,0.16)] pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setMenuOpen(false);
                        await onSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 hover:bg-rose-500/12 hover:text-rose-200 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Гарах</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={handleLoginClick}
              aria-label="Google хаягаар нэвтрэх"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[rgba(132,124,250,0.3)] bg-[#0E0E26]/75 px-2.5 text-xs font-medium text-[#E6E3FA] hover:border-[#A9A0FF] hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF] md:px-3"
            >
              <LogIn className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
              <span>{signingIn ? '...' : 'Нэвтрэх'}</span>
            </button>
          )}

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
            className="relative inline-flex h-9 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-2.5 text-xs font-semibold tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF] md:px-4"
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
