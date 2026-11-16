import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Move,
  PanelBottom,
  PanelTop,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { CONTENT_FIELDS, SITE_CONTENT_META_MAP } from '../data/siteContentLabels';
import { DEFAULT_SITE_CONTENT } from '../data/seedCatalog';
import type {
  CustomTextBlock,
  SiteContent,
  StoreConfig,
  TextFontFamily,
  TextOffset,
  TextStyleOverride,
} from '../types/store';
import {
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  TEXT_OFFSET_LIMIT,
  mergeSiteContent,
  sanitizeCustomTexts,
  sanitizeTextOffsets,
  sanitizeTextStyles,
} from '../utils/storeLogic';

export type StorefrontView = 'store' | 'collection' | 'sizing';

export type EditorSelection =
  | { kind: 'field'; key: keyof SiteContent }
  | { kind: 'custom'; id: string };

const INCLUDED_FONT_OPTIONS: Array<{
  value: TextFontFamily;
  label: string;
}> = [
  { value: 'sans', label: 'Manrope (Үндсэн)' },
  { value: 'display', label: 'Cormorant Garamond (Гарчиг)' },
  { value: 'script', label: 'Cormorant Italic (Налуу)' },
  { value: 'mono', label: 'Tabular UI (Хэмжээ/Тоо)' },
];

export function buildFontFamilyCSS(
  font?: TextFontFamily,
  fontSize?: number
): React.CSSProperties | undefined {
  if (!font && fontSize === undefined) return undefined;
  const style: React.CSSProperties = {};
  if (font === 'sans') {
    style.fontFamily = 'var(--font-sans)';
    style.fontStyle = 'normal';
  } else if (font === 'display') {
    style.fontFamily = 'var(--font-display)';
    style.fontStyle = 'normal';
  } else if (font === 'script') {
    style.fontFamily = 'var(--font-display)';
    style.fontStyle = 'italic';
    style.fontWeight = 600;
  } else if (font === 'mono') {
    style.fontFamily = 'var(--font-sans)';
    style.fontStyle = 'normal';
    style.fontVariantNumeric = 'tabular-nums';
    style.fontWeight = 600;
    style.letterSpacing = '0.06em';
  }
  if (fontSize !== undefined && Number.isFinite(fontSize) && fontSize > 0) {
    style.fontSize = `${fontSize}px`;
    style.lineHeight = fontSize >= 36 ? '1.1' : fontSize >= 20 ? '1.25' : '1.45';
  }
  return style;
}

interface VisualEditorContextValue {
  isEditMode: boolean;
  selection: EditorSelection | null;
  content: SiteContent;
  offsets: Record<string, TextOffset>;
  styles: Record<string, TextStyleOverride>;
  customTexts: CustomTextBlock[];
  selectField: (field: keyof SiteContent) => void;
  selectCustomText: (id: string) => void;
  setFieldOffset: (field: keyof SiteContent, offset: TextOffset) => void;
  updateCustomText: (id: string, patch: Partial<CustomTextBlock>) => void;
}

const VisualEditorContext = createContext<VisualEditorContextValue>({
  isEditMode: false,
  selection: null,
  content: DEFAULT_SITE_CONTENT,
  offsets: {},
  styles: {},
  customTexts: [],
  selectField: () => {},
  selectCustomText: () => {},
  setFieldOffset: () => {},
  updateCustomText: () => {},
});

export function useVisualEditor(): VisualEditorContextValue {
  return useContext(VisualEditorContext);
}

interface VisualEditorProviderProps {
  isEditMode: boolean;
  storeConfig: StoreConfig;
  committedSiteContent: SiteContent;
  currentView: StorefrontView;
  onSwitchView: (nextView: StorefrontView) => void;
  onSave: (
    nextContent: SiteContent,
    nextOffsets?: Record<string, TextOffset>,
    nextStyles?: Record<string, TextStyleOverride>,
    nextCustomTexts?: CustomTextBlock[]
  ) => Promise<void>;
  onExitToAdmin: () => void;
  children: React.ReactNode;
}

function areCustomTextsEqual(a: CustomTextBlock[], b: CustomTextBlock[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.view !== y.view ||
      x.text !== y.text ||
      x.x !== y.x ||
      x.y !== y.y ||
      x.font !== y.font ||
      x.fontSize !== y.fontSize
    ) {
      return false;
    }
  }
  return true;
}

export const VisualEditorProvider: React.FC<VisualEditorProviderProps> = ({
  isEditMode,
  storeConfig,
  committedSiteContent,
  currentView,
  onSwitchView,
  onSave,
  onExitToAdmin,
  children,
}) => {
  const [draftContent, setDraftContent] = useState<SiteContent>(committedSiteContent);
  const [draftOffsets, setDraftOffsets] = useState<Record<string, TextOffset>>(
    () => sanitizeTextOffsets(storeConfig.textOffsets) ?? {}
  );
  const [draftStyles, setDraftStyles] = useState<Record<string, TextStyleOverride>>(
    () => sanitizeTextStyles(storeConfig.textStyles) ?? {}
  );
  const [draftCustomTexts, setDraftCustomTexts] = useState<CustomTextBlock[]>(
    () => sanitizeCustomTexts(storeConfig.customTexts) ?? []
  );

  const [selection, setSelection] = useState<EditorSelection | null>(null);
  const [dockPosition, setDockPosition] = useState<'bottom' | 'top'>('bottom');
  const [collapsed, setCollapsed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const committedOffsets = useMemo(
    () => sanitizeTextOffsets(storeConfig.textOffsets) ?? {},
    [storeConfig.textOffsets]
  );
  const committedStyles = useMemo(
    () => sanitizeTextStyles(storeConfig.textStyles) ?? {},
    [storeConfig.textStyles]
  );
  const committedCustomTexts = useMemo(
    () => sanitizeCustomTexts(storeConfig.customTexts) ?? [],
    [storeConfig.customTexts]
  );

  // Sync drafts whenever entering visual edit mode
  const prevEditModeRef = useRef(false);
  useEffect(() => {
    if (isEditMode && !prevEditModeRef.current) {
      setDraftContent(mergeSiteContent(storeConfig.siteContent));
      setDraftOffsets(sanitizeTextOffsets(storeConfig.textOffsets) ?? {});
      setDraftStyles(sanitizeTextStyles(storeConfig.textStyles) ?? {});
      setDraftCustomTexts(sanitizeCustomTexts(storeConfig.customTexts) ?? []);
      setSelection(null);
      setErrorMsg(null);
      setToast(null);
      setCollapsed(false);
    }
    prevEditModeRef.current = isEditMode;
  }, [
    isEditMode,
    storeConfig.siteContent,
    storeConfig.textOffsets,
    storeConfig.textStyles,
    storeConfig.customTexts,
  ]);

  const activeContent = isEditMode ? draftContent : committedSiteContent;
  const activeOffsets = isEditMode ? draftOffsets : committedOffsets;
  const activeStyles = isEditMode ? draftStyles : committedStyles;
  const activeCustomTexts = isEditMode ? draftCustomTexts : committedCustomTexts;

  const selectField = useCallback((field: keyof SiteContent) => {
    setSelection({ kind: 'field', key: field });
    setCollapsed(false);
  }, []);

  const selectCustomText = useCallback((id: string) => {
    setSelection({ kind: 'custom', id });
    setCollapsed(false);
  }, []);

  const setFieldOffset = useCallback((field: keyof SiteContent, offset: TextOffset) => {
    const clampedX = Math.max(-TEXT_OFFSET_LIMIT, Math.min(TEXT_OFFSET_LIMIT, Math.round(offset.x)));
    const clampedY = Math.max(-TEXT_OFFSET_LIMIT, Math.min(TEXT_OFFSET_LIMIT, Math.round(offset.y)));
    setDraftOffsets((prev) => {
      if (clampedX === 0 && clampedY === 0) {
        if (!(field in prev)) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      }
      return {
        ...prev,
        [field]: { x: clampedX, y: clampedY },
      };
    });
  }, []);

  const setFieldStyle = useCallback(
    (field: keyof SiteContent, patch: Partial<TextStyleOverride>) => {
      setDraftStyles((prev) => {
        const existing = prev[field] ?? {};
        const nextEntry: TextStyleOverride = { ...existing, ...patch };
        if (!nextEntry.font) delete nextEntry.font;
        if (nextEntry.fontSize === undefined || nextEntry.fontSize <= 0) {
          delete nextEntry.fontSize;
        } else {
          nextEntry.fontSize = Math.max(
            FONT_SIZE_MIN,
            Math.min(FONT_SIZE_MAX, Math.round(nextEntry.fontSize))
          );
        }

        if (!nextEntry.font && nextEntry.fontSize === undefined) {
          if (!(field in prev)) return prev;
          const next = { ...prev };
          delete next[field];
          return next;
        }
        return {
          ...prev,
          [field]: nextEntry,
        };
      });
    },
    []
  );

  const updateCustomText = useCallback((id: string, patch: Partial<CustomTextBlock>) => {
    setDraftCustomTexts((prev) =>
      prev.map((block) => {
        if (block.id !== id) return block;
        const next: CustomTextBlock = { ...block, ...patch };
        if (patch.x !== undefined) {
          next.x = Math.max(-1200, Math.min(1200, Math.round(patch.x)));
        }
        if (patch.y !== undefined) {
          next.y = Math.max(-1200, Math.min(6000, Math.round(patch.y)));
        }
        if (patch.fontSize !== undefined) {
          next.fontSize = Math.max(
            FONT_SIZE_MIN,
            Math.min(FONT_SIZE_MAX, Math.round(patch.fontSize))
          );
        }
        if (patch.text !== undefined) {
          next.text = patch.text.slice(0, 400);
        }
        return next;
      })
    );
  }, []);

  const handleAddCustomText = useCallback(() => {
    if (draftCustomTexts.length >= 30) {
      setErrorMsg('Дээд тал нь 30 ширхэг шинэ текст нэмэх боломжтой.');
      return;
    }
    const id = `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const scrollOffset =
      typeof window !== 'undefined' ? Math.max(60, Math.min(5600, Math.round(window.scrollY + 140))) : 160;
    const newBlock: CustomTextBlock = {
      id,
      view: currentView,
      text: 'ШИНЭ ТЕКСТ',
      x: 0,
      y: scrollOffset,
      font: 'sans',
      fontSize: 18,
    };
    setDraftCustomTexts((prev) => [...prev, newBlock]);
    setSelection({ kind: 'custom', id });
    setCollapsed(false);
    setErrorMsg(null);
  }, [currentView, draftCustomTexts.length]);

  const handleDeleteCustomText = useCallback((id: string) => {
    setDraftCustomTexts((prev) => prev.filter((b) => b.id !== id));
    setSelection((prev) => (prev?.kind === 'custom' && prev.id === id ? null : prev));
  }, []);

  const nudgeSelected = useCallback(
    (dx: number, dy: number) => {
      if (!selection) return;
      if (selection.kind === 'field') {
        const key = selection.key;
        setDraftOffsets((prev) => {
          const cur = prev[key] ?? { x: 0, y: 0 };
          const nx = Math.max(-TEXT_OFFSET_LIMIT, Math.min(TEXT_OFFSET_LIMIT, cur.x + dx));
          const ny = Math.max(-TEXT_OFFSET_LIMIT, Math.min(TEXT_OFFSET_LIMIT, cur.y + dy));
          if (nx === 0 && ny === 0) {
            const next = { ...prev };
            delete next[key];
            return next;
          }
          return { ...prev, [key]: { x: nx, y: ny } };
        });
      } else {
        const id = selection.id;
        setDraftCustomTexts((prev) =>
          prev.map((block) =>
            block.id === id
              ? {
                  ...block,
                  x: Math.max(-1200, Math.min(1200, block.x + dx)),
                  y: Math.max(-1200, Math.min(6000, block.y + dy)),
                }
              : block
          )
        );
      }
    },
    [selection]
  );

  const hasChanges = useMemo(() => {
    if (!isEditMode) return false;
    for (const key of Object.keys(DEFAULT_SITE_CONTENT) as Array<keyof SiteContent>) {
      if ((draftContent[key] ?? '') !== (committedSiteContent[key] ?? '')) {
        return true;
      }
    }
    const draftOffsetKeys = Object.keys(draftOffsets);
    const committedOffsetKeys = Object.keys(committedOffsets);
    if (draftOffsetKeys.length !== committedOffsetKeys.length) return true;
    for (const k of draftOffsetKeys) {
      const a = draftOffsets[k];
      const b = committedOffsets[k];
      if (!a || !b || a.x !== b.x || a.y !== b.y) return true;
    }

    const draftStyleKeys = Object.keys(draftStyles);
    const committedStyleKeys = Object.keys(committedStyles);
    if (draftStyleKeys.length !== committedStyleKeys.length) return true;
    for (const k of draftStyleKeys) {
      const a = draftStyles[k];
      const b = committedStyles[k];
      if (!a || !b || a.font !== b.font || a.fontSize !== b.fontSize) return true;
    }

    if (!areCustomTextsEqual(draftCustomTexts, committedCustomTexts)) return true;

    return false;
  }, [
    isEditMode,
    draftContent,
    committedSiteContent,
    draftOffsets,
    committedOffsets,
    draftStyles,
    committedStyles,
    draftCustomTexts,
    committedCustomTexts,
  ]);

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const cleanOffsets = sanitizeTextOffsets(draftOffsets);
      const cleanStyles = sanitizeTextStyles(draftStyles);
      const cleanCustomTexts = sanitizeCustomTexts(draftCustomTexts);
      await onSave(draftContent, cleanOffsets, cleanStyles, cleanCustomTexts);
      setToast('Текст, фонт, хэмжээ болон байршлын өөрчлөлт хадгалагдлаа.');
      setTimeout(() => setToast(null), 3200);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Хадгалахад алдаа гарлаа.');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedFieldKey = selection?.kind === 'field' ? selection.key : null;
  const selectedCustomBlock =
    selection?.kind === 'custom'
      ? draftCustomTexts.find((b) => b.id === selection.id) ?? null
      : null;

  const selectedMeta = selectedFieldKey ? SITE_CONTENT_META_MAP[selectedFieldKey] : undefined;
  const selectedFieldOffset = selectedFieldKey
    ? draftOffsets[selectedFieldKey] ?? { x: 0, y: 0 }
    : { x: 0, y: 0 };
  const selectedFieldStyle = selectedFieldKey ? draftStyles[selectedFieldKey] ?? {} : {};
  const movedCount = Object.keys(draftOffsets).length;
  const customTextsOnView = draftCustomTexts.filter((b) => b.view === currentView);

  const ctxValue = useMemo<VisualEditorContextValue>(
    () => ({
      isEditMode,
      selection,
      content: activeContent,
      offsets: activeOffsets,
      styles: activeStyles,
      customTexts: activeCustomTexts,
      selectField,
      selectCustomText,
      setFieldOffset,
      updateCustomText,
    }),
    [
      isEditMode,
      selection,
      activeContent,
      activeOffsets,
      activeStyles,
      activeCustomTexts,
      selectField,
      selectCustomText,
      setFieldOffset,
      updateCustomText,
    ]
  );

  const activeFontValue = selectedCustomBlock
    ? selectedCustomBlock.font ?? 'sans'
    : selectedFieldStyle.font ?? '';
  const activeFontSize = selectedCustomBlock
    ? selectedCustomBlock.fontSize ?? 18
    : selectedFieldStyle.fontSize;

  return (
    <VisualEditorContext.Provider value={ctxValue}>
      {children}

      {isEditMode && (
        <aside
          aria-label="Шууд текст болон байршил засварлагч"
          className={`fixed inset-x-0 z-50 px-3 sm:px-6 pointer-events-none ${
            dockPosition === 'bottom' ? 'bottom-3' : 'top-20'
          }`}
        >
          <div className="pointer-events-auto mx-auto max-w-[1100px] rounded-xl border border-[#A9A0FF]/45 bg-[#09081C]/95 text-[#F2F0FA] shadow-[0_20px_50px_rgba(3,2,18,0.85)] backdrop-blur-xl">
            {/* Top Toolbar Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(132,124,250,0.22)] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded bg-[#5848F2]/25 px-2.5 py-1 text-[11px] font-semibold text-[#C6C0FF]">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>Шууд текст засварлагч</span>
                </span>

                {/* Page switcher right inside live mode */}
                <div className="flex items-center gap-1 rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] p-0.5 text-[11px]">
                  {(
                    [
                      ['store', 'Нүүр'],
                      ['collection', 'Цуглуулга'],
                      ['sizing', 'Хэмжээ'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSwitchView(id)}
                      className={`rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        currentView === id
                          ? 'bg-[#8E82FA] text-[#04030D]'
                          : 'text-[#A4A4C8] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Add brand new custom text on active page */}
                <button
                  type="button"
                  onClick={handleAddCustomText}
                  className="inline-flex items-center gap-1 rounded-md border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Шинэ текст нэмэх</span>
                </button>

                {movedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftOffsets({})}
                    title="Зөөсөн бүх үндсэн текстийн байршлыг анхны цэгт буцаах"
                    className="inline-flex items-center gap-1 rounded border border-[rgba(132,124,250,0.28)] px-2 py-1 text-[11px] text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Байршил ({movedCount})</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDockPosition((p) => (p === 'bottom' ? 'top' : 'bottom'))}
                  title={dockPosition === 'bottom' ? 'Самбарыг дээр гаргах' : 'Самбарыг доор буулгах'}
                  className="inline-flex items-center gap-1 rounded-md border border-[rgba(132,124,250,0.25)] px-2.5 py-1.5 text-[11px] font-medium text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                >
                  {dockPosition === 'bottom' ? (
                    <>
                      <PanelTop className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Дээр</span>
                    </>
                  ) : (
                    <>
                      <PanelBottom className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Доор</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCollapsed((c) => !c)}
                  aria-label={collapsed ? 'Засварлагч дэлгэх' : 'Засварлагч хураах'}
                  className="inline-flex items-center gap-1 rounded-md border border-[rgba(132,124,250,0.25)] px-2 py-1.5 text-[11px] text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                >
                  {collapsed ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onExitToAdmin}
                  className="inline-flex items-center gap-1 rounded-md border border-[rgba(132,124,250,0.28)] px-3 py-1.5 text-xs font-medium text-[#D2D0EE] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Админ руу буцах</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving || !hasChanges}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-3.5 py-1.5 text-xs font-semibold text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isSaving ? 'Хадгалж байна...' : 'Хадгалах'}</span>
                </button>
              </div>
            </div>

            {/* Body Inspector */}
            {!collapsed && (
              <div className="px-4 py-3">
                {toast && (
                  <div className="mb-2.5 rounded border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-200">
                    {toast}
                  </div>
                )}
                {errorMsg && (
                  <div className="mb-2.5 rounded border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs text-rose-200">
                    {errorMsg}
                  </div>
                )}

                {selectedFieldKey || selectedCustomBlock ? (
                  <div className="space-y-3">
                    {/* Row 1: Text input + Remove / Restore */}
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="visual-editor-text-input"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EFE0F7]"
                        >
                          <Type className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                          <span>
                            {selectedCustomBlock
                              ? 'Шинэ текст (чөлөөт байрлалтай)'
                              : selectedMeta?.label ?? selectedFieldKey}
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                          {selectedFieldKey && (
                            <>
                              {(draftContent[selectedFieldKey] ?? '').trim().length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftContent((prev) => ({
                                      ...prev,
                                      [selectedFieldKey]: '',
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  <span>Текст устгах</span>
                                </button>
                              )}
                              {draftContent[selectedFieldKey] !==
                                DEFAULT_SITE_CONTENT[selectedFieldKey] && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftContent((prev) => ({
                                      ...prev,
                                      [selectedFieldKey]: DEFAULT_SITE_CONTENT[selectedFieldKey],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] text-[#A4A4C8] hover:text-white cursor-pointer"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                  <span>Анхны текст</span>
                                </button>
                              )}
                            </>
                          )}

                          {selectedCustomBlock && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomText(selectedCustomBlock.id)}
                              className="inline-flex items-center gap-1 rounded border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Бүрэн устгах</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedCustomBlock ? (
                        <textarea
                          id="visual-editor-text-input"
                          rows={2}
                          maxLength={400}
                          placeholder="Шинэ текстээ энд бичнэ үү..."
                          value={selectedCustomBlock.text}
                          onChange={(e) =>
                            updateCustomText(selectedCustomBlock.id, { text: e.target.value })
                          }
                          className="w-full rounded-lg border border-[rgba(132,124,250,0.34)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#A9A0FF] focus:outline-none"
                        />
                      ) : selectedFieldKey &&
                        (selectedMeta?.multiline ||
                          (draftContent[selectedFieldKey] ?? '').includes('\n')) ? (
                        <textarea
                          id="visual-editor-text-input"
                          rows={2}
                          maxLength={400}
                          placeholder="Хоосон бол дэлгүүр дээр харагдахгүй (устгагдсан)..."
                          value={draftContent[selectedFieldKey] ?? ''}
                          onChange={(e) =>
                            setDraftContent((prev) => ({
                              ...prev,
                              [selectedFieldKey]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-[rgba(132,124,250,0.34)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#A9A0FF] focus:outline-none"
                        />
                      ) : selectedFieldKey ? (
                        <input
                          id="visual-editor-text-input"
                          type="text"
                          maxLength={400}
                          placeholder="Хоосон орхивол дэлгүүр дээр харагдахгүй..."
                          value={draftContent[selectedFieldKey] ?? ''}
                          onChange={(e) =>
                            setDraftContent((prev) => ({
                              ...prev,
                              [selectedFieldKey]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-[rgba(132,124,250,0.34)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#A9A0FF] focus:outline-none"
                        />
                      ) : null}
                    </div>

                    {/* Row 2: Font family + Font size + Position controls */}
                    <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
                      {/* Included Fonts Picker */}
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(132,124,250,0.24)] bg-[#050512]/90 px-3 py-2 lg:col-span-4">
                        <label
                          htmlFor="visual-editor-font-select"
                          className="shrink-0 text-[11px] font-medium text-[#C6C0FF]"
                        >
                          Фонт:
                        </label>
                        <select
                          id="visual-editor-font-select"
                          value={activeFontValue}
                          onChange={(e) => {
                            const val = e.target.value as TextFontFamily | '';
                            if (selectedCustomBlock) {
                              updateCustomText(selectedCustomBlock.id, {
                                font: (val || 'sans') as TextFontFamily,
                              });
                            } else if (selectedFieldKey) {
                              setFieldStyle(selectedFieldKey, {
                                font: val === '' ? undefined : (val as TextFontFamily),
                              });
                            }
                          }}
                          className="min-w-0 flex-1 rounded border border-[rgba(132,124,250,0.3)] bg-[#09081C] px-2 py-1 text-xs text-[#F2F0FA] focus:border-[#A9A0FF] focus:outline-none"
                        >
                          {!selectedCustomBlock && <option value="">Анхдагч фонт</option>}
                          {INCLUDED_FONT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Font Size Control */}
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(132,124,250,0.24)] bg-[#050512]/90 px-3 py-2 lg:col-span-4">
                        <span className="shrink-0 text-[11px] font-medium text-[#C6C0FF]">
                          Хэмжээ:
                        </span>
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const base = activeFontSize ?? 16;
                              const nextSize = Math.max(FONT_SIZE_MIN, base - 1);
                              if (selectedCustomBlock) {
                                updateCustomText(selectedCustomBlock.id, { fontSize: nextSize });
                              } else if (selectedFieldKey) {
                                setFieldStyle(selectedFieldKey, { fontSize: nextSize });
                              }
                            }}
                            aria-label="Үсэг жижигрүүлэх"
                            className="rounded border border-[rgba(132,124,250,0.28)] p-1 text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>

                          <input
                            type="range"
                            aria-label="Үсгийн хэмжээ"
                            min={FONT_SIZE_MIN}
                            max={FONT_SIZE_MAX}
                            value={activeFontSize ?? 16}
                            onChange={(e) => {
                              const nextSize = Number(e.target.value);
                              if (selectedCustomBlock) {
                                updateCustomText(selectedCustomBlock.id, { fontSize: nextSize });
                              } else if (selectedFieldKey) {
                                setFieldStyle(selectedFieldKey, { fontSize: nextSize });
                              }
                            }}
                            className="h-1.5 min-w-0 flex-1 accent-[#8E82FA] cursor-pointer"
                          />

                          <button
                            type="button"
                            onClick={() => {
                              const base = activeFontSize ?? 16;
                              const nextSize = Math.min(FONT_SIZE_MAX, base + 1);
                              if (selectedCustomBlock) {
                                updateCustomText(selectedCustomBlock.id, { fontSize: nextSize });
                              } else if (selectedFieldKey) {
                                setFieldStyle(selectedFieldKey, { fontSize: nextSize });
                              }
                            }}
                            aria-label="Үсэг томруулах"
                            className="rounded border border-[rgba(132,124,250,0.28)] p-1 text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>

                          <span className="font-mono-data w-12 text-right text-[11px] text-[#EFE0F7]">
                            {activeFontSize !== undefined ? `${activeFontSize}px` : 'Анхны'}
                          </span>

                          {selectedFieldKey && selectedFieldStyle.fontSize !== undefined && (
                            <button
                              type="button"
                              onClick={() =>
                                setFieldStyle(selectedFieldKey, { fontSize: undefined })
                              }
                              title="Анхны хэмжээнд буцаах"
                              className="rounded border border-[rgba(132,124,250,0.25)] p-1 text-[#A4A4C8] hover:text-white cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Position Mover Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(132,124,250,0.24)] bg-[#050512]/90 px-3 py-2 lg:col-span-4">
                        <div className="flex items-center gap-1.5">
                          <Move className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                          <div className="font-mono-data text-[11px] text-[#D2D0EE]">
                            <span className="text-[#8E82FA]">X:</span>
                            {selectedCustomBlock ? selectedCustomBlock.x : selectedFieldOffset.x}{' '}
                            <span className="ml-1 text-[#8E82FA]">Y:</span>
                            {selectedCustomBlock ? selectedCustomBlock.y : selectedFieldOffset.y}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => nudgeSelected(e.shiftKey ? -16 : -4, 0)}
                            aria-label="Зүүн тийш зөөх"
                            title="Зүүн тийш зөөх (Shift = 16px)"
                            className="rounded border border-[rgba(132,124,250,0.28)] p-1.5 text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                          >
                            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => nudgeSelected(0, e.shiftKey ? -16 : -4)}
                            aria-label="Дээш зөөх"
                            title="Дээш зөөх (Shift = 16px)"
                            className="rounded border border-[rgba(132,124,250,0.28)] p-1.5 text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => nudgeSelected(0, e.shiftKey ? 16 : 4)}
                            aria-label="Доош зөөх"
                            title="Доош зөөх (Shift = 16px)"
                            className="rounded border border-[rgba(132,124,250,0.28)] p-1.5 text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => nudgeSelected(e.shiftKey ? 16 : 4, 0)}
                            aria-label="Баруун тийш зөөх"
                            title="Баруун тийш зөөх (Shift = 16px)"
                            className="rounded border border-[rgba(132,124,250,0.28)] p-1.5 text-[#C6C0FF] hover:border-[#A9A0FF] hover:text-white cursor-pointer"
                          >
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                          {selectedFieldKey &&
                            (selectedFieldOffset.x !== 0 || selectedFieldOffset.y !== 0) && (
                              <button
                                type="button"
                                onClick={() => setFieldOffset(selectedFieldKey, { x: 0, y: 0 })}
                                title="Энэ текстийн байршлыг тэглэх"
                                className="ml-1 rounded border border-[rgba(132,124,250,0.3)] p-1.5 text-[#EFE0F7] hover:border-[#A9A0FF] cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[#C6C0FF]">
                      Хуудас дээрх дурын текст дээр <strong className="text-white">дарж засах, устгах, фонт/хэмжээ солих</strong> эсвэл{' '}
                      <strong className="text-white">хулганаар чирж зөөнө үү</strong>.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {customTextsOnView.length > 0 && (
                        <select
                          aria-label="Нэмсэн текст сонгох"
                          value=""
                          onChange={(e) => {
                            if (e.target.value) selectCustomText(e.target.value);
                          }}
                          className="rounded-md border border-sky-400/35 bg-[#050512] px-2.5 py-1.5 text-xs text-sky-200 focus:border-sky-400 focus:outline-none sm:w-48"
                        >
                          <option value="">Нэмсэн текст ({customTextsOnView.length})...</option>
                          {customTextsOnView.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.text.slice(0, 28) || '(Хоосон шинэ текст)'}
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        aria-label="Эсвэл жагсаалтаас текст сонгох"
                        value=""
                        onChange={(e) => {
                          const key = e.target.value as keyof SiteContent;
                          if (key) selectField(key);
                        }}
                        className="rounded-md border border-[rgba(132,124,250,0.3)] bg-[#050512] px-2.5 py-1.5 text-xs text-[#F2F0FA] focus:border-[#A9A0FF] focus:outline-none sm:w-56"
                      >
                        <option value="">Жагсаалтаас сонгох...</option>
                        {CONTENT_FIELDS.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </VisualEditorContext.Provider>
  );
};

interface EditableTextProps {
  field: keyof SiteContent;
  as?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4';
  className?: string;
  children?: React.ReactNode;
}

export const EditableText: React.FC<EditableTextProps> = ({
  field,
  as = 'span',
  className = '',
  children,
}) => {
  const { isEditMode, selection, content, offsets, styles, selectField, setFieldOffset } =
    useVisualEditor();

  const rawText = content[field] ?? '';
  const isEmpty = !children && rawText.trim().length === 0;
  const offset = offsets[field];
  const styleOverride = styles[field];
  const hasOffset = Boolean(offset && (offset.x !== 0 || offset.y !== 0));
  const isSelected = isEditMode && selection?.kind === 'field' && selection.key === field;
  const dragMovedRef = useRef(false);

  // Completely hidden on the public storefront when removed by admin
  if (!isEditMode && isEmpty) {
    return null;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!isEditMode || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    selectField(field);

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = offset?.x ?? 0;
    const origY = offset?.y ?? 0;
    dragMovedRef.current = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragMovedRef.current && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      dragMovedRef.current = true;
      setFieldOffset(field, { x: origX + dx, y: origY + dy });
    };

    const onEnd = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  const handleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!isEditMode) return;
    e.preventDefault();
    e.stopPropagation();
    selectField(field);
  };

  const needsInlineBlock =
    as === 'span' &&
    (hasOffset || isEditMode) &&
    !/\b(block|inline-block|flex|inline-flex|grid|inline-grid)\b/.test(className);

  const editClasses = isEditMode
    ? isSelected
      ? 'cursor-grab active:cursor-grabbing select-none touch-none rounded-sm ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#04030D] bg-[#5848F2]/20'
      : 'cursor-grab active:cursor-grabbing select-none touch-none rounded-sm hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#A9A0FF] hover:bg-[#5848F2]/10'
    : '';

  const emptyEditBadgeClass =
    isEditMode && isEmpty
      ? 'border border-dashed border-[#A9A0FF]/45 px-2 py-0.5 text-[11px] font-normal not-italic tracking-normal text-[#A4A4C8]'
      : '';

  const mergedClassName = [
    needsInlineBlock ? 'inline-block' : '',
    isEmpty && isEditMode ? '' : className,
    emptyEditBadgeClass,
    editClasses,
  ]
    .filter(Boolean)
    .join(' ');

  const fontCss = isEmpty ? undefined : buildFontFamilyCSS(styleOverride?.font, styleOverride?.fontSize);
  const combinedStyle: React.CSSProperties | undefined =
    hasOffset || fontCss
      ? {
          ...(fontCss ?? {}),
          ...(hasOffset ? { transform: `translate3d(${offset!.x}px, ${offset!.y}px, 0)` } : {}),
        }
      : undefined;

  const Tag = as;
  const fieldLabel = SITE_CONTENT_META_MAP[field]?.label ?? field;

  return (
    <Tag
      data-editable-field={isEditMode ? field : undefined}
      className={mergedClassName || undefined}
      style={combinedStyle}
      onPointerDown={isEditMode ? handlePointerDown : undefined}
      onClick={isEditMode ? handleClick : undefined}
      title={isEditMode ? `${fieldLabel} — Дарж засах эсвэл чирж зөөх` : undefined}
    >
      {children ?? (isEmpty && isEditMode ? `[Хоосон: ${fieldLabel}]` : rawText)}
    </Tag>
  );
};

interface CustomTextsLayerProps {
  view: StorefrontView;
}

export const CustomTextsLayer: React.FC<CustomTextsLayerProps> = ({ view }) => {
  const { isEditMode, selection, customTexts, selectCustomText, updateCustomText } =
    useVisualEditor();

  const blocks = useMemo(
    () => customTexts.filter((block) => block.view === view),
    [customTexts, view]
  );

  if (blocks.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {blocks.map((block) => {
        const isEmpty = block.text.trim().length === 0;
        if (!isEditMode && isEmpty) return null;

        const isSelected = isEditMode && selection?.kind === 'custom' && selection.id === block.id;
        const fontCss = buildFontFamilyCSS(block.font ?? 'sans', block.fontSize ?? 18);

        const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
          if (!isEditMode || e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          selectCustomText(block.id);

          const startX = e.clientX;
          const startY = e.clientY;
          const origX = block.x;
          const origY = block.y;

          const onMove = (ev: PointerEvent) => {
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
            updateCustomText(block.id, { x: origX + dx, y: origY + dy });
          };

          const onEnd = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onEnd);
            window.removeEventListener('pointercancel', onEnd);
          };

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onEnd);
          window.addEventListener('pointercancel', onEnd);
        };

        return (
          <div
            key={block.id}
            data-custom-text-id={block.id}
            onPointerDown={isEditMode ? handlePointerDown : undefined}
            onClick={
              isEditMode
                ? (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    selectCustomText(block.id);
                  }
                : undefined
            }
            style={{
              ...(fontCss ?? {}),
              position: 'absolute',
              left: '50%',
              top: 0,
              transform: `translate3d(calc(-50% + ${block.x}px), ${block.y}px, 0)`,
            }}
            className={`max-w-[90vw] whitespace-pre-line text-center text-[#F2F0FA] ${
              isEditMode
                ? isSelected
                  ? 'pointer-events-auto cursor-grab active:cursor-grabbing select-none touch-none rounded-sm px-2.5 py-1 ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#04030D] bg-[#5848F2]/25'
                  : 'pointer-events-auto cursor-grab active:cursor-grabbing select-none touch-none rounded-sm px-2.5 py-1 outline outline-1 outline-dashed outline-sky-400/60 bg-[#050512]/50 hover:outline-sky-300'
                : 'pointer-events-none'
            }`}
            title={isEditMode ? 'Шинэ текст — Дарж засах эсвэл чирж зөөх' : undefined}
          >
            {isEmpty && isEditMode ? '[Хоосон шинэ текст]' : block.text}
          </div>
        );
      })}
    </div>
  );
};
