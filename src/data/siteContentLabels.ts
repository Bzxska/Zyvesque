import type { SiteContent } from '../types/store';

export type ContentGroup =
  | 'all'
  | 'nav'
  | 'hero'
  | 'catalog'
  | 'lookbook'
  | 'sizing'
  | 'checkout'
  | 'tracker';

export interface ContentFieldMeta {
  key: keyof SiteContent;
  group: Exclude<ContentGroup, 'all'>;
  label: string;
  multiline?: boolean;
}

export const CONTENT_FIELDS: ContentFieldMeta[] = [
  // Цэс ба Хөл
  { key: 'navCollection', group: 'nav', label: 'Дээд цэс: Бүх бараа' },
  { key: 'navSizing', group: 'nav', label: 'Дээд цэс: Хэмжээ' },
  { key: 'navTracker', group: 'nav', label: 'Дээд цэс: Захиалга шалгах' },
  { key: 'navCartLabel', group: 'nav', label: 'Дээд цэс: Сагс товч' },
  { key: 'footerTagline', group: 'nav', label: 'Хөл хэсэг: Брэндийн тайлбар', multiline: true },
  { key: 'instagramHandle', group: 'nav', label: 'Instagram: Хаягийн нэр (ж.нь @zyvesque)' },
  { key: 'instagramUrl', group: 'nav', label: 'Instagram: Бүтэн холбоос (https://instagram.com/...)' },

  // Эхлэл (Hero)
  { key: 'heroRightLabel', group: 'hero', label: 'Эхлэл: Дээд шошго' },
  { key: 'heroTitlePrefix', group: 'hero', label: 'Эхлэл: Гарчиг 1-р мөр' },
  { key: 'heroTitleHighlight', group: 'hero', label: 'Эхлэл: Гарчиг тодотгол мөр' },
  { key: 'heroTitleScript', group: 'hero', label: 'Эхлэл: Уран бичмэл гарчиг' },
  { key: 'heroSubtitle', group: 'hero', label: 'Эхлэл: Дэлгэрэнгүй тайлбар', multiline: true },
  { key: 'heroPrimaryCta', group: 'hero', label: 'Эхлэл: Үндсэн товч' },
  { key: 'heroShowcaseFooter', group: 'hero', label: 'Эхлэл: Эмблем доод шошго' },
  { key: 'heroRightTag', group: 'hero', label: 'Эхлэл карт: Шошго' },
  { key: 'heroRightNote', group: 'hero', label: 'Эхлэл карт: Тайлбар текст' },

  // Онцлох ба Цуглуулга
  { key: 'featuredKicker', group: 'catalog', label: 'Онцлох хэсэг: Дээд мөр' },
  { key: 'featuredTitle', group: 'catalog', label: 'Онцлох хэсэг: Гарчиг' },
  { key: 'featuredScript', group: 'catalog', label: 'Онцлох хэсэг: Тодотгол үг' },
  { key: 'featuredViewAllLabel', group: 'catalog', label: 'Онцлох хэсэг: Бүгдийг үзэх товч' },
  { key: 'featuredRemainingPrefix', group: 'catalog', label: 'Онцлох хэсэг: Үлдсэн загвар угтвар' },
  { key: 'featuredRemainingSuffix', group: 'catalog', label: 'Онцлох хэсэг: Үлдсэн загвар дагавар' },
  { key: 'collectionKicker', group: 'catalog', label: 'Бүх барааны хуудас: Дээд мөр' },
  { key: 'collectionTitle', group: 'catalog', label: 'Бүх барааны хуудас: Гарчиг' },
  { key: 'collectionScript', group: 'catalog', label: 'Бүх барааны хуудас: Тодотгол үг' },
  { key: 'collectionSubtitle', group: 'catalog', label: 'Бүх барааны хуудас: Тайлбар', multiline: true },
  { key: 'collectionBackHomeLabel', group: 'catalog', label: 'Бүх барааны хуудас: Буцах холбоос' },
  { key: 'collectionCountPrefix', group: 'catalog', label: 'Бүх бараа: Нийт тооны шошго' },
  { key: 'collectionResultPrefix', group: 'catalog', label: 'Бүх бараа: Илэрцийн шошго' },
  { key: 'collectionSearchPlaceholder', group: 'catalog', label: 'Бүх бараа: Хайлтын талбарын санамж' },
  { key: 'collectionAllCategoryLabel', group: 'catalog', label: 'Ангилал: Бүгд товч' },
  { key: 'categoryOuterwearLabel', group: 'catalog', label: 'Ангилал: Гадуур хувцас' },
  { key: 'categoryHoodiesLabel', group: 'catalog', label: 'Ангилал: Хүүди' },
  { key: 'categoryTeesLabel', group: 'catalog', label: 'Ангилал: Футболк' },
  { key: 'categoryBottomsLabel', group: 'catalog', label: 'Ангилал: Өмд' },
  { key: 'categoryAccessoriesLabel', group: 'catalog', label: 'Ангилал: Аксессуар' },
  { key: 'collectionEmptyTitle', group: 'catalog', label: 'Бүх бараа: Бараа олдоогүй гарчиг' },
  { key: 'collectionEmptyHint', group: 'catalog', label: 'Бүх бараа: Бараа олдоогүй тайлбар' },
  { key: 'collectionClearFilterBtn', group: 'catalog', label: 'Бүх бараа: Шүүлтүүр цэвэрлэх товч' },
  { key: 'productDetailBtn', group: 'catalog', label: 'Барааны карт: Дэлгэрэнгүй товч' },
  { key: 'productAddBtn', group: 'catalog', label: 'Барааны карт: Сагсанд нэмэх товч' },
  { key: 'productOutOfStockLabel', group: 'catalog', label: 'Барааны карт: Дууссан шошго' },
  { key: 'productStockLeftSuffix', group: 'catalog', label: 'Барааны карт: Үлдэгдлийн дагавар' },

  // Захиалах заавар
  { key: 'lookbookKicker', group: 'lookbook', label: 'Захиалах заавар: Дээд мөр' },
  { key: 'lookbookTitle', group: 'lookbook', label: 'Захиалах заавар: Гарчиг' },
  { key: 'lookbookScript', group: 'lookbook', label: 'Захиалах заавар: Тодотгол үг' },
  { key: 'lookbookIntro', group: 'lookbook', label: 'Захиалах заавар: Танилцуулга текст', multiline: true },
  { key: 'lookbookRuralNotice', group: 'lookbook', label: 'Захиалах заавар: Орон нутгийн хүргэлтийн гарчиг' },
  { key: 'lookbookStep1Title', group: 'lookbook', label: 'Алхам 1: Гарчиг' },
  { key: 'lookbookStep1Body', group: 'lookbook', label: 'Алхам 1: Тайлбар', multiline: true },
  { key: 'guideStep1Badge', group: 'lookbook', label: 'Алхам 1 карт: Дээд шошго' },
  { key: 'guideStep1CardTitle', group: 'lookbook', label: 'Алхам 1 карт: Гарчиг' },
  { key: 'guideStep1CardNote', group: 'lookbook', label: 'Алхам 1 карт: Доод тайлбар', multiline: true },
  { key: 'lookbookStep2Title', group: 'lookbook', label: 'Алхам 2: Гарчиг' },
  { key: 'lookbookStep2Body', group: 'lookbook', label: 'Алхам 2: Тайлбар', multiline: true },
  { key: 'guideStep2Badge', group: 'lookbook', label: 'Алхам 2 карт: Дээд шошго' },
  { key: 'guideStep2BankLabel', group: 'lookbook', label: 'Алхам 2 карт: Банк мөрийн нэр' },
  { key: 'guideStep2AccountLabel', group: 'lookbook', label: 'Алхам 2 карт: Данс мөрийн нэр' },
  { key: 'guideStep2HolderLabel', group: 'lookbook', label: 'Алхам 2 карт: Эзэмшигч мөрийн нэр' },
  { key: 'guideStep2MemoTitle', group: 'lookbook', label: 'Алхам 2 карт: Гүйлгээний утга гарчиг' },
  { key: 'guideStep2MemoExample', group: 'lookbook', label: 'Алхам 2 карт: Утгын жишээ текст' },
  { key: 'guideStep2MemoHint', group: 'lookbook', label: 'Алхам 2 карт: Санамж тайлбар', multiline: true },
  { key: 'guideStep2FooterLeft', group: 'lookbook', label: 'Алхам 2 карт: Доод зүүн шошго' },
  { key: 'guideStep2FooterRight', group: 'lookbook', label: 'Алхам 2 карт: Доод баруун шошго' },
  { key: 'lookbookStep3Title', group: 'lookbook', label: 'Алхам 3: Гарчиг' },
  { key: 'lookbookStep3Body', group: 'lookbook', label: 'Алхам 3: Тайлбар', multiline: true },
  { key: 'guideStep3Badge', group: 'lookbook', label: 'Алхам 3 карт: Дээд шошго' },
  { key: 'guideStep3Check1', group: 'lookbook', label: 'Алхам 3 карт: Шалгалтын алхам 1' },
  { key: 'guideStep3Check2', group: 'lookbook', label: 'Алхам 3 карт: Шалгалтын алхам 2' },
  { key: 'guideStep3CardNote', group: 'lookbook', label: 'Алхам 3 карт: Доод тайлбар', multiline: true },

  // Хэмжээ
  { key: 'sizingBackHomeLabel', group: 'sizing', label: 'Хэмжээ хуудас: Буцах холбоос' },
  { key: 'sizingKicker', group: 'sizing', label: 'Хэмжээ хуудас: Дээд мөр' },
  { key: 'sizingTitle', group: 'sizing', label: 'Хэмжээ хуудас: Гарчиг' },
  { key: 'sizingScript', group: 'sizing', label: 'Хэмжээ хуудас: Тодотгол үг' },
  { key: 'sizingSubtitle', group: 'sizing', label: 'Хэмжээ хуудас: Тайлбар', multiline: true },
  { key: 'sizingBadge', group: 'sizing', label: 'Хэмжээ хуудас: Баруун шошго' },
  { key: 'sizingCalcTitle', group: 'sizing', label: 'Тооцоолуур: Гарчиг' },
  { key: 'sizingCalcSubtitle', group: 'sizing', label: 'Тооцоолуур: Тайлбар', multiline: true },
  { key: 'sizingHeightLabel', group: 'sizing', label: 'Тооцоолуур: Өндрийн шошго' },
  { key: 'sizingWeightLabel', group: 'sizing', label: 'Тооцоолуур: Жингийн шошго' },
  { key: 'sizingGarmentPickTitle', group: 'sizing', label: 'Тооцоолуур: Хувцас сонгох гарчиг' },
  { key: 'sizingResultKicker', group: 'sizing', label: 'Тооцоолуур: Үр дүнгийн дээд мөр' },
  { key: 'sizingResultLabel', group: 'sizing', label: 'Тооцоолуур: Таарах размерын тайлбар' },
  { key: 'sizingAddSizeCtaSuffix', group: 'sizing', label: 'Тооцоолуур: Сагсанд нэмэх товчны дагавар' },
  { key: 'sizingInspectBtn', group: 'sizing', label: 'Тооцоолуур: Загвар үзэх товч' },
  { key: 'sizingChartKicker', group: 'sizing', label: 'Хэмжээний хүснэгт: Дээд мөр' },
  { key: 'sizingChartTitle', group: 'sizing', label: 'Хэмжээний хүснэгт: Гарчиг' },
  { key: 'sizingTabTops', group: 'sizing', label: 'Хүснэгт таб: Хүүди ба Куртка' },
  { key: 'sizingTabTees', group: 'sizing', label: 'Хүснэгт таб: Футболк' },
  { key: 'sizingTabBottoms', group: 'sizing', label: 'Хүснэгт таб: Өмд' },
  { key: 'sizingTabAccessories', group: 'sizing', label: 'Хүснэгт таб: Аксессуар' },

  // Сагс, Төлбөр & Барааны цонх
  { key: 'productModalFabricLabel', group: 'checkout', label: 'Барааны цонх: Даавууны шошго' },
  { key: 'productModalStockLabel', group: 'checkout', label: 'Барааны цонх: Үлдэгдлийн шошго' },
  { key: 'productModalSizeLabel', group: 'checkout', label: 'Барааны цонх: Хэмжээ сонгох гарчиг' },
  { key: 'productModalCalcLinkLabel', group: 'checkout', label: 'Барааны цонх: Хэмжээ тооцоолох холбоос' },
  { key: 'productModalDeliveryNote', group: 'checkout', label: 'Барааны цонх: Доод тайлбар' },
  { key: 'cartTitle', group: 'checkout', label: 'Сагсны цонх: Гарчиг' },
  { key: 'cartEmptyTitle', group: 'checkout', label: 'Хоосон сагс: Гарчиг' },
  { key: 'cartEmptyBody', group: 'checkout', label: 'Хоосон сагс: Тайлбар', multiline: true },
  { key: 'cartEmptyCta', group: 'checkout', label: 'Хоосон сагс: Цуглуулга үзэх товч' },
  { key: 'cartCheckoutTitle', group: 'checkout', label: 'Төлбөрийн цонх: Гарчиг' },
  { key: 'cartBankCardTitle', group: 'checkout', label: 'Төлбөрийн цонх: Банкны данс гарчиг' },
  { key: 'checkoutMemoTitle', group: 'checkout', label: 'Төлбөрийн цонх: Утга анхааруулга гарчиг' },
  { key: 'checkoutMemoBody', group: 'checkout', label: 'Төлбөрийн цонх: Утга анхааруулга тайлбар', multiline: true },
  { key: 'cartShippingSectionTitle', group: 'checkout', label: 'Төлбөрийн цонх: Хүргэлтийн хэсэг гарчиг' },
  { key: 'cartTransferSectionTitle', group: 'checkout', label: 'Төлбөрийн цонх: Шилжүүлгийн хэсэг гарчиг' },
  { key: 'cartMemoConfirmText', group: 'checkout', label: 'Төлбөрийн цонх: Баталгаажуулах чагт текст', multiline: true },
  { key: 'cartSubtotalLabel', group: 'checkout', label: 'Сагс/Төлбөр: Барааны дүн шошго' },
  { key: 'cartShippingLabel', group: 'checkout', label: 'Сагс/Төлбөр: Хүргэлтийн шошго' },
  { key: 'cartFreeShippingLabel', group: 'checkout', label: 'Сагс/Төлбөр: Үнэгүй хүргэлт үг' },
  { key: 'cartTotalLabel', group: 'checkout', label: 'Сагс/Төлбөр: Нийт дүн шошго' },
  { key: 'cartProceedBtn', group: 'checkout', label: 'Сагсны цонх: Үргэлжлүүлэх товч' },
  { key: 'cartReceiptTitle', group: 'checkout', label: 'Захиалгын баримт: Гарчиг' },
  { key: 'cartReceiptBadge', group: 'checkout', label: 'Захиалгын баримт: Дээд шошго' },
  { key: 'cartReceiptTrackBtn', group: 'checkout', label: 'Захиалгын баримт: Хянах товч' },
  { key: 'cartReceiptContinueBtn', group: 'checkout', label: 'Захиалгын баримт: Үргэлжлүүлэх товч' },
  { key: 'noRefundPolicyTitle', group: 'checkout', label: 'Бодлого: Буцаалтын бодлого гарчиг' },
  { key: 'noRefundPolicyText', group: 'checkout', label: 'Бодлого: Товч хураангуй', multiline: true },
  { key: 'returnPolicyEligibilityTitle', group: 'checkout', label: 'Бодлого 1: Буцаалт хүлээн авах гарчиг' },
  { key: 'returnPolicyEligibilityBody', group: 'checkout', label: 'Бодлого 1: Буцаалт хүлээн авах нөхцөл', multiline: true },
  { key: 'returnPolicyNonReturnableTitle', group: 'checkout', label: 'Бодлого 2: Буцаах боломжгүй гарчиг' },
  { key: 'returnPolicyNonReturnableBody', group: 'checkout', label: 'Бодлого 2: Буцаах боломжгүй нөхцөл', multiline: true },
  { key: 'returnPolicyContactTitle', group: 'checkout', label: 'Бодлого 3: Холбоо барих гарчиг' },
  { key: 'returnPolicyContactBody', group: 'checkout', label: 'Бодлого 3: Холбоо барих мэдээлэл', multiline: true },

  // Хянагч & Төлөв
  { key: 'trackerTitle', group: 'tracker', label: 'Захиалга хянагч: Гарчиг' },
  { key: 'trackerGuestSubtitle', group: 'tracker', label: 'Захиалга хянагч: Зочны тайлбар' },
  { key: 'trackerSearchPlaceholder', group: 'tracker', label: 'Захиалга хянагч: Хайлтын талбарын санамж' },
  { key: 'trackerLoginBtn', group: 'tracker', label: 'Захиалга хянагч: Нэвтрэх товч' },
  { key: 'trackerEmptyTitle', group: 'tracker', label: 'Захиалга хянагч: Хоосон үеийн гарчиг' },
  { key: 'trackerEmptyBody', group: 'tracker', label: 'Захиалга хянагч: Хоосон үеийн тайлбар', multiline: true },
  { key: 'statusPendingLabel', group: 'tracker', label: 'Захиалгын төлөв: Шалгагдаж байна' },
  { key: 'statusVerifiedLabel', group: 'tracker', label: 'Захиалгын төлөв: Баталгаажсан' },
  { key: 'statusShippedLabel', group: 'tracker', label: 'Захиалгын төлөв: Илгээгдсэн' },
  { key: 'statusCancelledLabel', group: 'tracker', label: 'Захиалгын төлөв: Цуцлагдсан' },
];

export const CONTENT_GROUPS: Array<{ id: ContentGroup; label: string }> = [
  { id: 'all', label: 'Бүх текст' },
  { id: 'nav', label: 'Цэс ба Хөл' },
  { id: 'hero', label: 'Эхлэл хэсэг' },
  { id: 'catalog', label: 'Онцлох & Цуглуулга' },
  { id: 'lookbook', label: 'Захиалах заавар' },
  { id: 'sizing', label: 'Хэмжээ' },
  { id: 'checkout', label: 'Сагс & Төлбөр' },
  { id: 'tracker', label: 'Хянагч & Төлөв' },
];

export const SITE_CONTENT_META_MAP: Partial<Record<keyof SiteContent, ContentFieldMeta>> =
  Object.fromEntries(CONTENT_FIELDS.map((f) => [f.key, f]));
