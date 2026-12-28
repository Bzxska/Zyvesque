import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertCircle, ArrowLeft, Check, Clock, Copy, Landmark, Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import type {
  CartItem,
  CheckoutFieldErrors,
  CheckoutFormInput,
  Order,
  Product,
  SiteContent,
  StoreConfig,
} from '../types/store';
import { MONGOLIAN_BANKS, OTHER_BANK_OPTION } from '../data/mongoliaBanks';
import {
  MONGOLIA_LOCATIONS,
  getSubDistrictsForProvince,
  getUnitsForSubDistrict,
} from '../data/mongoliaLocations';
import {
  type DeliveryAddressErrors,
  type StructuredDeliveryAddress,
  buildDefaultTransferRef,
  buildFormattedShippingAddress,
  calculateOrderSummary,
  calculateSubtotal,
  formatCurrency,
  formatOrderCountdown,
  getSizeStock,
  validateCheckoutForm,
  validatePromoCode,
  validateStructuredDeliveryAddress,
} from '../utils/storeLogic';
import { getPromoUsageCount } from '../services/firestoreService';
import { MotifRenderer } from './ChromeMotifs';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  storeConfig: StoreConfig;
  siteContent: SiteContent;
  user?: User | null;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onSubmitOrder: (form: CheckoutFormInput) => Promise<Order>;
  onOpenTracker: () => void;
}

type DrawerStep = 'bag' | 'checkout' | 'receipt';

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  products,
  storeConfig,
  siteContent,
  user,
  onUpdateQty,
  onRemoveItem,
  onSubmitOrder,
  onOpenTracker,
}) => {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [countdownNowMs, setCountdownNowMs] = useState(() => Date.now());
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [confirmedMemoIdentity, setConfirmedMemoIdentity] = useState(false);
  const [memoConfirmError, setMemoConfirmError] = useState<string | null>(null);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | undefined>(undefined);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [promoUsageCounts, setPromoUsageCounts] = useState<Record<string, number>>({});
  const [checkingPromo, setCheckingPromo] = useState(false);

  const [form, setForm] = useState<CheckoutFormInput>({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    shippingAddress: '',
    city: 'Улаанбаатар',
    postalCode: '',
    bankTransferRef: '',
    senderBankName: '',
    senderAccountName: '',
    transferNote: '',
  });
  const [selectedBankOption, setSelectedBankOption] = useState<string>('');
  const [addressParts, setAddressParts] = useState<StructuredDeliveryAddress>({
    provinceCity: 'Улаанбаатар',
    districtSoum: '',
    khorooBag: '',
    building: '',
    apartment: '',
    extraNote: '',
  });
  const [addressErrors, setAddressErrors] = useState<DeliveryAddressErrors>({});

  useEffect(() => {
    if (!user) return;
    const displayName = user.displayName?.trim() ?? '';
    const email = user.email?.trim() ?? '';
    if (!displayName && !email) return;
    setForm((prev) => {
      const nextName = prev.customerName.trim() ? prev.customerName : displayName;
      const nextEmail = prev.customerEmail.trim() ? prev.customerEmail : email;
      if (nextName === prev.customerName && nextEmail === prev.customerEmail) return prev;
      return {
        ...prev,
        customerName: nextName,
        customerEmail: nextEmail,
      };
    });
  }, [user, isOpen]);

  useEffect(() => {
    if (!isOpen || step !== 'receipt' || !confirmedOrder?.paymentExpiresAt) return;
    setCountdownNowMs(Date.now());
    const id = window.setInterval(() => setCountdownNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen, step, confirmedOrder?.paymentExpiresAt]);

  if (!isOpen) return null;

  const totals = calculateOrderSummary(cart, storeConfig, appliedPromoCode, {
    usageCounts: promoUsageCounts,
  });
  const activePromoConfigured = (storeConfig.promoCodes ?? []).some((p) => p.active);

  const getItemMaxStock = (item: CartItem): number | null => {
    const product = products.find((p) => p.id === item.productId);
    if (!product || product.unlimitedStock) return null;
    return getSizeStock(product, item.size);
  };

  const handleApplyPromo = async () => {
    const normalized = promoInput.trim().toUpperCase();
    const subtotal = calculateSubtotal(cart);
    const matched = (storeConfig.promoCodes ?? []).find(
      (p) => p.code.trim().toUpperCase() === normalized
    );

    let nextUsageCounts = promoUsageCounts;
    if (matched && matched.active && typeof matched.maxUses === 'number' && matched.maxUses > 0) {
      setCheckingPromo(true);
      try {
        const liveUsed = await getPromoUsageCount(matched.code);
        nextUsageCounts = { ...promoUsageCounts, [matched.code.toUpperCase()]: liveUsed };
        setPromoUsageCounts(nextUsageCounts);
      } finally {
        setCheckingPromo(false);
      }
    }

    const check = validatePromoCode(promoInput, subtotal, storeConfig.promoCodes, {
      usageCounts: nextUsageCounts,
    });
    if (!check.valid || !check.promo) {
      setPromoFeedback(check.error ?? 'Промо код хүчингүй байна.');
      return;
    }
    setAppliedPromoCode(check.promo.code);
    setPromoInput(check.promo.code);
    setPromoFeedback(null);
  };

  const handleClearPromo = () => {
    setAppliedPromoCode(undefined);
    setPromoInput('');
    setPromoFeedback(null);
  };

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(null);
    }
  };

  const handleFieldChange = (field: keyof CheckoutFormInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const cleanName = form.customerName.trim();
  const cleanPhone = form.customerPhone.trim();
  const suggestedTransferMemo =
    cleanName && cleanPhone
      ? `${cleanName} ${cleanPhone}`
      : cleanName
      ? `${cleanName} 99112233`
      : 'Бат-Эрдэнэ 99112233';

  const handleCheckoutSubmit = async () => {
    setSubmitError(null);
    setMemoConfirmError(null);

    for (const item of cart) {
      const avail = getItemMaxStock(item);
      if (avail !== null && item.quantity > avail) {
        setSubmitError(
          `«${item.name} (${item.size})» хэмжээнээс одоогоор ${avail} ширхэг л бэлэн байна.`
        );
        return;
      }
    }

    const formattedAddress = buildFormattedShippingAddress(addressParts);
    const preparedForm: CheckoutFormInput = {
      ...form,
      city: addressParts.provinceCity.trim(),
      shippingAddress: formattedAddress,
      postalCode: form.postalCode.trim() || '00000',
      bankTransferRef: buildDefaultTransferRef(form.customerName, form.customerPhone),
      promoCode: totals.appliedPromoCode,
    };
    const addressValidation = validateStructuredDeliveryAddress(addressParts);
    const validation = validateCheckoutForm(preparedForm);
    if (!addressValidation.valid || !validation.valid || !confirmedMemoIdentity) {
      setAddressErrors(addressValidation.errors);
      setFieldErrors(validation.errors);
      if (!confirmedMemoIdentity) {
        setMemoConfirmError(
          'Банкны гүйлгээний утга дээр өөрийн нэр болон утасны дугаараа бичсэн болохыг чагталж баталгаажуулна уу.'
        );
      }
      return;
    }
    setAddressErrors({});

    setSubmitting(true);
    try {
      if (appliedPromoCode) {
        const liveUsed = await getPromoUsageCount(appliedPromoCode);
        const refreshedCounts = {
          ...promoUsageCounts,
          [appliedPromoCode.toUpperCase()]: liveUsed,
        };
        setPromoUsageCounts(refreshedCounts);
        const recheck = validatePromoCode(
          appliedPromoCode,
          calculateSubtotal(cart),
          storeConfig.promoCodes,
          { usageCounts: refreshedCounts }
        );
        if (!recheck.valid) {
          setAppliedPromoCode(undefined);
          setPromoFeedback(recheck.error ?? 'Промо код хүчингүй болсон байна.');
          setSubmitError(
            `${recheck.error ?? 'Промо код хүчингүй болсон байна.'} Шинэчлэгдсэн дүнгээ шалгаад дахин илгээнэ үү.`
          );
          setSubmitting(false);
          return;
        }
      }

      const order = await onSubmitOrder(preparedForm);
      setConfirmedOrder(order);
      setConfirmedMemoIdentity(false);
      setAppliedPromoCode(undefined);
      setPromoInput('');
      setStep('receipt');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Банкны шилжүүлгийн захиалга илгээж чадсангүй.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseDrawer = () => {
    if (step === 'receipt') {
      setStep('bag');
      setConfirmedOrder(null);
      setConfirmedMemoIdentity(false);
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Сагс ба банкны шилжүүлгийн төлбөр"
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[rgba(132,124,250,0.22)] bg-[#070716] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[rgba(132,124,250,0.16)] px-6 py-4">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                aria-label="Сагс руу буцах"
                className="rounded p-1 text-[#9B9BC2] hover:text-[#F2F0FA] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <h2 className="font-display text-xl font-semibold text-[#F2F0FA]">
              {step === 'bag' && `${siteContent.cartTitle} (${totals.itemsCount})`}
              {step === 'checkout' && siteContent.cartCheckoutTitle}
              {step === 'receipt' && siteContent.cartReceiptTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Сагсны цонх хаах"
            className="rounded p-1.5 text-[#9B9BC2] hover:text-[#F2F0FA] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'bag' && (
            <>
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <p className="text-base font-medium text-[#F2F0FA]">{siteContent.cartEmptyTitle}</p>
                  <p className="mt-1 max-w-xs text-xs text-[#9B9BC2]">
                    {siteContent.cartEmptyBody}
                  </p>
                  <button
                    type="button"
                    onClick={handleCloseDrawer}
                    className="mt-6 rounded-md bg-[#8E82FA] px-5 py-2.5 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] cursor-pointer"
                  >
                    {siteContent.cartEmptyCta}
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[rgba(132,124,250,0.14)]">
                  {cart.map((item) => {
                    const maxAvail = getItemMaxStock(item);
                    const atLimit = maxAvail !== null && item.quantity >= maxAvail;
                    return (
                      <li key={`${item.productId}-${item.size}`} className="flex gap-4 py-4">
                        <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-[rgba(132,124,250,0.22)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-1">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <MotifRenderer motifType={item.motifType} className="h-12 w-12" />
                          )}
                        </div>
                        <div className="flex flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium text-[#F2F0FA]">{item.name}</p>
                              <p className="mt-0.5 text-xs text-[#9B9BC2]">
                                Хэмжээ: {item.size}
                                {maxAvail !== null && (
                                  <span className="ml-2 font-mono-data text-[11px] text-[#A9A0FF]">
                                    (Үлдэгдэл: {maxAvail}ш)
                                  </span>
                                )}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.productId, item.size)}
                              aria-label={`${item.name} (${item.size}) хасах`}
                              className="text-[#9B9BC2] hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center rounded border border-[rgba(132,124,250,0.2)] bg-[#050512]">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.productId, item.size, -1)}
                                aria-label={`${item.name} тоо ширхэг хасах`}
                                className="px-2.5 py-1 text-[#9B9BC2] hover:text-[#F2F0FA] cursor-pointer"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span className="font-mono-data px-2.5 text-xs text-[#F2F0FA]">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={atLimit}
                                onClick={() => onUpdateQty(item.productId, item.size, 1)}
                                aria-label={`${item.name} тоо ширхэг нэмэх`}
                                className="px-2.5 py-1 text-[#9B9BC2] hover:text-[#F2F0FA] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                            <p className="font-mono-data text-sm font-semibold text-[#F2F0FA]">
                              {formatCurrency(item.unitPrice * item.quantity)}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {step === 'checkout' && (
            <div className="space-y-6">
              {/* Receiving Bank Details Card */}
              <div className="rounded-md border border-[rgba(132,124,250,0.24)] bg-[#100F28] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#A9A0FF]">
                    <Landmark className="h-4 w-4" aria-hidden="true" />
                    <span>{siteContent.cartBankCardTitle}</span>
                  </div>
                  <span className="font-mono-data text-sm font-semibold text-[#F2F0FA]">
                    Төлөх дүн: {formatCurrency(totals.total)}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#9B9BC2]">
                  {storeConfig.transferInstructions}
                </p>

                {/* Mandatory Name & Phone Memo Callout */}
                <div className="mt-3 rounded border border-amber-400/35 bg-amber-500/10 p-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold tracking-wide text-amber-200">
                        {siteContent.checkoutMemoTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-amber-100/80">
                        {siteContent.checkoutMemoBody}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 rounded border border-amber-400/25 bg-[#050512]/80 px-2.5 py-1.5">
                        <span className="font-mono-data truncate text-xs font-semibold text-[#F2F0FA]">
                          {suggestedTransferMemo}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('memo', suggestedTransferMemo)}
                          aria-label="Гүйлгээний утгын загвар хуулах"
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-[rgba(132,124,250,0.3)] bg-[#100F28] px-2 py-0.5 text-[11px] font-medium text-[#C6C0FF] hover:text-white cursor-pointer"
                        >
                          {copiedField === 'memo' ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                              <span>Хуулсан</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              <span>Хуулах</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <dl className="mt-4 space-y-2 border-t border-[rgba(132,124,250,0.14)] pt-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#9B9BC2]">Банк</dt>
                    <dd className="font-medium text-[#F2F0FA]">{storeConfig.bankName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#9B9BC2]">Хүлээн авагч</dt>
                    <dd className="font-medium text-[#F2F0FA]">{storeConfig.accountHolder}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#9B9BC2]">Дансны дугаар</dt>
                    <dd className="flex items-center gap-2">
                      <span className="font-mono-data font-semibold text-[#A9A0FF]">
                        {storeConfig.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('acct', storeConfig.accountNumber)}
                        aria-label="Дансны дугаар хуулах"
                        className="rounded border border-[rgba(132,124,250,0.22)] p-1 text-[#9B9BC2] hover:text-[#F2F0FA] cursor-pointer"
                      >
                        {copiedField === 'acct' ? (
                          <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    </dd>
                  </div>
                </dl>

                {(storeConfig.orderExpiryMinutes ?? 30) > 0 && (
                  <div className="mt-3 flex items-center gap-2 rounded border border-[rgba(132,124,250,0.28)] bg-[#060516]/80 px-3 py-2 text-[11px] text-[#C6C0FF]">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                    <span>
                      Захиалга илгээснээр барааны үлдэгдэл танд{' '}
                      <strong className="font-mono-data text-[#F2F0FA]">
                        {storeConfig.orderExpiryMinutes ?? 30} минут
                      </strong>{' '}
                      автоматаар хадгалагдана.
                    </span>
                  </div>
                )}
              </div>

              {/* Shipping & Transfer Reference Form */}
              <form
                id="bank-transfer-checkout-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleCheckoutSubmit();
                }}
                noValidate
                className="space-y-4"
              >
                <p className="text-xs font-semibold tracking-wide text-[#F2F0FA]">
                  {siteContent.cartShippingSectionTitle}
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="chk-name" className="block text-xs text-[#9B9BC2]">
                      Бүтэн нэр *
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      value={form.customerName}
                      onChange={(e) => handleFieldChange('customerName', e.target.value)}
                      className="mt-1 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
                    />
                    {fieldErrors.customerName && (
                      <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.customerName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-email" className="block text-xs text-[#9B9BC2]">
                      Имэйл хаяг *
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      value={form.customerEmail}
                      onChange={(e) => handleFieldChange('customerEmail', e.target.value)}
                      className="mt-1 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
                    />
                    {fieldErrors.customerEmail && (
                      <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.customerEmail}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="chk-phone" className="block text-xs text-[#9B9BC2]">
                    Холбоо барих утас (8 орон) *
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={8}
                    value={form.customerPhone}
                    onChange={(e) =>
                      handleFieldChange(
                        'customerPhone',
                        e.target.value.replace(/\D/g, '').slice(0, 8)
                      )
                    }
                    placeholder="99112233"
                    className="mt-1 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                  />
                  {fieldErrors.customerPhone && (
                    <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.customerPhone}</p>
                  )}
                </div>

                {/* Structured Mongolia Delivery Location */}
                {(() => {
                  const subDistricts = getSubDistrictsForProvince(addressParts.provinceCity);
                  const unitOptions = getUnitsForSubDistrict(
                    addressParts.provinceCity,
                    addressParts.districtSoum
                  );
                  return (
                    <div className="space-y-3.5">
                      <div>
                        <label
                          htmlFor="chk-city"
                          className="block text-[11px] font-medium tracking-wider text-[#9B9BC2] uppercase"
                        >
                          ХОТ / АЙМАГ <span className="text-rose-400">*</span>
                        </label>
                        <select
                          id="chk-city"
                          value={addressParts.provinceCity}
                          onChange={(e) => {
                            const nextProvince = e.target.value;
                            setAddressParts((prev) => ({
                              ...prev,
                              provinceCity: nextProvince,
                              districtSoum: '',
                              khorooBag: '',
                            }));
                            setForm((prev) => ({ ...prev, city: nextProvince }));
                            setAddressErrors((prev) => {
                              const next = { ...prev };
                              delete next.provinceCity;
                              delete next.districtSoum;
                              delete next.khorooBag;
                              return next;
                            });
                          }}
                          className="mt-1.5 w-full rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2.5 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
                        >
                          {MONGOLIA_LOCATIONS.map((prov) => (
                            <option key={prov.id} value={prov.id}>
                              {prov.name}
                            </option>
                          ))}
                        </select>
                        {addressErrors.provinceCity && (
                          <p className="mt-1 text-[11px] text-rose-400">
                            {addressErrors.provinceCity}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="chk-district"
                          className="block text-[11px] font-medium tracking-wider text-[#9B9BC2] uppercase"
                        >
                          ДҮҮРЭГ / СУМ <span className="text-rose-400">*</span>
                        </label>
                        <select
                          id="chk-district"
                          value={addressParts.districtSoum}
                          onChange={(e) => {
                            const nextDistrict = e.target.value;
                            setAddressParts((prev) => ({
                              ...prev,
                              districtSoum: nextDistrict,
                              khorooBag: '',
                            }));
                            setAddressErrors((prev) => {
                              const next = { ...prev };
                              delete next.districtSoum;
                              delete next.khorooBag;
                              return next;
                            });
                          }}
                          className="mt-1.5 w-full rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2.5 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
                        >
                          <option value="">Сонгох...</option>
                          {subDistricts.map((sub) => (
                            <option key={sub.name} value={sub.name}>
                              {sub.name}
                            </option>
                          ))}
                        </select>
                        {addressErrors.districtSoum && (
                          <p className="mt-1 text-[11px] text-rose-400">
                            {addressErrors.districtSoum}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="chk-khoroo"
                          className="block text-[11px] font-medium tracking-wider text-[#9B9BC2] uppercase"
                        >
                          ХОРОО / БАГ <span className="text-rose-400">*</span>
                        </label>
                        <select
                          id="chk-khoroo"
                          disabled={!addressParts.districtSoum}
                          value={addressParts.khorooBag}
                          onChange={(e) => {
                            const nextUnit = e.target.value;
                            setAddressParts((prev) => ({
                              ...prev,
                              khorooBag: nextUnit,
                            }));
                            if (addressErrors.khorooBag) {
                              setAddressErrors((prev) => {
                                const next = { ...prev };
                                delete next.khorooBag;
                                return next;
                              });
                            }
                          }}
                          className="mt-1.5 w-full rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2.5 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <option value="">
                            {addressParts.districtSoum ? 'Сонгох...' : 'Эхлээд дүүрэг / сум сонгоно уу'}
                          </option>
                          {unitOptions.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                        {addressErrors.khorooBag && (
                          <p className="mt-1 text-[11px] text-rose-400">
                            {addressErrors.khorooBag}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="chk-building"
                            className="block text-[11px] font-medium tracking-wider text-[#9B9BC2] uppercase"
                          >
                            БАЙР <span className="text-rose-400">*</span>
                          </label>
                          <input
                            id="chk-building"
                            type="text"
                            maxLength={80}
                            value={addressParts.building}
                            onChange={(e) => {
                              const val = e.target.value;
                              setAddressParts((prev) => ({ ...prev, building: val }));
                              if (addressErrors.building) {
                                setAddressErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.building;
                                  return next;
                                });
                              }
                            }}
                            placeholder="Байрны нэр, дугаар"
                            className="mt-1.5 w-full rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2.5 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                          />
                          {addressErrors.building && (
                            <p className="mt-1 text-[11px] text-rose-400">
                              {addressErrors.building}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="chk-apartment"
                            className="block text-[11px] font-medium tracking-wider text-[#9B9BC2] uppercase"
                          >
                            ТООТ <span className="text-rose-400">*</span>
                          </label>
                          <input
                            id="chk-apartment"
                            type="text"
                            maxLength={40}
                            value={addressParts.apartment}
                            onChange={(e) => {
                              const val = e.target.value;
                              setAddressParts((prev) => ({ ...prev, apartment: val }));
                              if (addressErrors.apartment) {
                                setAddressErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.apartment;
                                  return next;
                                });
                              }
                            }}
                            placeholder="Хаалганы тоот"
                            className="mt-1.5 w-full rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2.5 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                          />
                          {addressErrors.apartment && (
                            <p className="mt-1 text-[11px] text-rose-400">
                              {addressErrors.apartment}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="chk-addr-extra"
                          className="block text-[11px] font-medium tracking-wider text-[#9B9BC2] uppercase"
                        >
                          НЭМЭЛТ МЭДЭЭЛЭЛ
                        </label>
                        <input
                          id="chk-addr-extra"
                          type="text"
                          maxLength={120}
                          value={addressParts.extraNote ?? ''}
                          onChange={(e) =>
                            setAddressParts((prev) => ({ ...prev, extraNote: e.target.value }))
                          }
                          placeholder="Орц, давхар, орцны код гэх мэт"
                          className="mt-1.5 w-full rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2.5 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })()}

                <div className="border-t border-[rgba(132,124,250,0.14)] pt-4">
                  <p className="text-xs font-semibold tracking-wide text-[#F2F0FA]">
                    {siteContent.cartTransferSectionTitle}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="chk-bank" className="block text-xs text-[#9B9BC2]">
                      Шилжүүлсэн банк *
                    </label>
                    <select
                      id="chk-bank"
                      value={selectedBankOption}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedBankOption(val);
                        if (val === OTHER_BANK_OPTION) {
                          handleFieldChange('senderBankName', '');
                        } else {
                          handleFieldChange('senderBankName', val);
                        }
                      }}
                      className="mt-1 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
                    >
                      <option value="">Сонгох...</option>
                      {MONGOLIAN_BANKS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                      <option value={OTHER_BANK_OPTION}>{OTHER_BANK_OPTION}</option>
                    </select>
                    {selectedBankOption === OTHER_BANK_OPTION && (
                      <input
                        id="chk-bank-custom"
                        type="text"
                        maxLength={100}
                        value={form.senderBankName}
                        onChange={(e) => handleFieldChange('senderBankName', e.target.value)}
                        placeholder="Банк эсвэл цахим хэтэвчний нэр"
                        className="mt-2 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                      />
                    )}
                    {fieldErrors.senderBankName && (
                      <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.senderBankName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="chk-holder" className="block text-xs text-[#9B9BC2]">
                      Шилжүүлэгчийн дансны нэр *
                    </label>
                    <input
                      id="chk-holder"
                      type="text"
                      value={form.senderAccountName}
                      onChange={(e) => handleFieldChange('senderAccountName', e.target.value)}
                      className="mt-1 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
                    />
                    {fieldErrors.senderAccountName && (
                      <p className="mt-1 text-[11px] text-rose-400">
                        {fieldErrors.senderAccountName}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="chk-note" className="block text-xs text-[#9B9BC2]">
                    Нэмэлт тэмдэглэл (Заавал биш)
                  </label>
                  <input
                    id="chk-note"
                    type="text"
                    value={form.transferNote}
                    onChange={(e) => handleFieldChange('transferNote', e.target.value)}
                    placeholder="Хүргэлт эсвэл гүйлгээний нэмэлт мэдээлэл"
                    className="mt-1 w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                  />
                </div>

                <div className="rounded border border-[rgba(132,124,250,0.22)] bg-[#0A091D] p-3">
                  <p className="text-[11px] font-semibold text-[#EFE0F7]">
                    {siteContent.noRefundPolicyTitle}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#B4B4D8]">
                    {siteContent.noRefundPolicyText}
                  </p>
                  <details className="mt-2 border-t border-[rgba(132,124,250,0.15)] pt-2 text-[11px] text-[#B4B4D8]">
                    <summary className="cursor-pointer font-medium text-[#A9A0FF] hover:text-[#EFE0F7]">
                      Буцаалтын дэлгэрэнгүй нөхцөл ба холбоо барих
                    </summary>
                    <div className="mt-2 space-y-2.5">
                      <div>
                        <p className="font-semibold text-[#EFE0F7]">
                          {siteContent.returnPolicyEligibilityTitle}
                        </p>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">
                          {siteContent.returnPolicyEligibilityBody}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#EFE0F7]">
                          {siteContent.returnPolicyNonReturnableTitle}
                        </p>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">
                          {siteContent.returnPolicyNonReturnableBody}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#EFE0F7]">
                          {siteContent.returnPolicyContactTitle}
                        </p>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">
                          {siteContent.returnPolicyContactBody}
                        </p>
                      </div>
                    </div>
                  </details>
                </div>

                <div
                  className={`rounded border p-3 transition-colors ${
                    memoConfirmError
                      ? 'border-rose-500/50 bg-rose-950/20'
                      : 'border-[rgba(132,124,250,0.2)] bg-[#0B0A1F]'
                  }`}
                >
                  <label htmlFor="chk-memo-confirm" className="flex cursor-pointer items-start gap-2.5">
                    <input
                      id="chk-memo-confirm"
                      type="checkbox"
                      checked={confirmedMemoIdentity}
                      onChange={(e) => {
                        setConfirmedMemoIdentity(e.target.checked);
                        if (e.target.checked) setMemoConfirmError(null);
                      }}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[rgba(132,124,250,0.4)] bg-[#050512] accent-[#8E82FA]"
                    />
                    <span className="text-xs leading-relaxed text-[#E2E0F5]">
                      {siteContent.cartMemoConfirmText}
                    </span>
                  </label>
                  {memoConfirmError && (
                    <p className="mt-1.5 text-[11px] text-rose-400">{memoConfirmError}</p>
                  )}
                </div>

                {submitError && (
                  <p role="alert" className="rounded border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                    {submitError}
                  </p>
                )}
              </form>
            </div>
          )}

          {step === 'receipt' && confirmedOrder && (
            <div className="space-y-5 py-4">
              <div className="rounded-md border border-emerald-500/30 bg-emerald-950/20 p-5">
                <p className="text-xs font-medium text-emerald-300">{siteContent.cartReceiptBadge}</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-semibold text-[#F2F0FA]">
                    Захиалга {confirmedOrder.orderNumber}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleCopy('orderNum', confirmedOrder.orderNumber)}
                    className="inline-flex items-center gap-1.5 rounded border border-emerald-400/35 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:border-emerald-300 hover:text-white cursor-pointer"
                  >
                    {copiedField === 'orderNum' ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Хуулагдлаа
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Дугаар хуулах
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#9B9BC2]">
                  Төлөв: <strong className="text-[#F2F0FA]">{siteContent.statusPendingLabel}</strong>. Манай баг{' '}
                  <span className="font-mono-data text-[#A9A0FF]">
                    {confirmedOrder.customerPhone}
                  </span>{' '}
                  дугаар болон шилжүүлгийн мэдээллийг шалгаж баталгаажуулна.
                </p>
                {confirmedOrder.paymentExpiresAt && (() => {
                  const countdown = formatOrderCountdown(
                    confirmedOrder.paymentExpiresAt,
                    countdownNowMs
                  );
                  if (!countdown) return null;
                  return (
                    <div
                      className={`mt-3 flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
                        countdown.expired
                          ? 'border-rose-500/35 bg-rose-950/30 text-rose-200'
                          : 'border-amber-400/35 bg-amber-500/10 text-amber-100'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {countdown.expired
                            ? 'Нөөц хадгалах хугацаа дууссан'
                            : 'Барааны нөөц хадгалах үлдсэн хугацаа'}
                        </span>
                      </span>
                      <span className="font-mono-data text-sm font-semibold">
                        {countdown.label}
                      </span>
                    </div>
                  );
                })()}
                <p className="mt-2 rounded border border-[rgba(132,124,250,0.2)] bg-[#050512]/80 px-3 py-2 text-[11px] leading-relaxed text-[#C6C0FF]">
                  Ямар ч утас, компьютер дээр «Захиалга» хэсэгт зөвхөн{' '}
                  <strong className="text-[#F2F0FA]">утасны дугаараа</strong> оруулаад захиалга баталгаажсан эсэхийг шууд шалгах боломжтой.
                </p>
              </div>

              <dl className="space-y-2.5 rounded-md border border-[rgba(132,124,250,0.16)] bg-[#09081B] p-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#9B9BC2]">Хүлээн авагч</dt>
                  <dd className="text-[#F2F0FA]">{confirmedOrder.customerName}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9B9BC2]">Утасны дугаар</dt>
                  <dd className="font-mono-data text-[#F2F0FA]">{confirmedOrder.customerPhone}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="shrink-0 text-[#9B9BC2]">Хүргэлтийн хаяг</dt>
                  <dd className="text-right text-[#F2F0FA]">
                    {confirmedOrder.city}, {confirmedOrder.shippingAddress}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9B9BC2]">Шилжүүлсэн банк</dt>
                  <dd className="text-[#F2F0FA]">{confirmedOrder.senderBankName}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9B9BC2]">Шилжүүлэгчийн дансны нэр</dt>
                  <dd className="text-[#F2F0FA]">{confirmedOrder.senderAccountName}</dd>
                </div>
                <div className="flex justify-between border-t border-[rgba(132,124,250,0.14)] pt-2.5">
                  <dt className="font-medium text-[#F2F0FA]">Нийт төлсөн дүн</dt>
                  <dd className="font-mono-data font-semibold text-[#F2F0FA]">
                    {formatCurrency(confirmedOrder.total)}
                  </dd>
                </div>
              </dl>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    handleCloseDrawer();
                    onOpenTracker();
                  }}
                  className="flex-1 rounded-md border border-[rgba(132,124,250,0.24)] py-2.5 text-xs font-semibold text-[#F2F0FA] hover:border-[#8E82FA] cursor-pointer"
                >
                  {siteContent.cartReceiptTrackBtn}
                </button>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  className="flex-1 rounded-md bg-[#8E82FA] py-2.5 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] cursor-pointer"
                >
                  {siteContent.cartReceiptContinueBtn}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'receipt' && cart.length > 0 && (
          <div className="border-t border-[rgba(132,124,250,0.18)] bg-[#09081B] px-6 py-4">
            {step === 'bag' && (activePromoConfigured || appliedPromoCode) && (
              <div className="mb-3 border-b border-[rgba(132,124,250,0.12)] pb-3">
                {totals.appliedPromoCode ? (
                  <div className="flex items-center justify-between rounded border border-emerald-500/30 bg-emerald-950/25 px-3 py-1.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="font-mono-data font-semibold">
                        {totals.appliedPromoCode}
                      </span>
                      <span>(-{formatCurrency(totals.discountAmount)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleClearPromo}
                      className="text-[11px] text-[#9B9BC2] hover:text-white cursor-pointer"
                    >
                      Арилгах
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex gap-2">
                      <label htmlFor="cart-promo-input" className="sr-only">
                        Промо код
                      </label>
                      <input
                        id="cart-promo-input"
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoFeedback) setPromoFeedback(null);
                        }}
                        placeholder="Промо код оруулах (ж.нь: ZYV10)"
                        className="font-mono-data flex-1 rounded border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-1.5 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={checkingPromo}
                        onClick={() => void handleApplyPromo()}
                        className="rounded border border-[rgba(132,124,250,0.3)] bg-[#100F28] px-3 py-1.5 text-xs font-medium text-[#C6C0FF] hover:border-[#8E82FA] hover:text-white disabled:opacity-50 cursor-pointer"
                      >
                        {checkingPromo ? 'Шалгаж байна...' : 'Хэрэглэх'}
                      </button>
                    </div>
                    {(promoFeedback || totals.promoError) && (
                      <p className="mt-1 text-[11px] text-amber-300">
                        {promoFeedback ?? totals.promoError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#9B9BC2]">
                <span>{siteContent.cartSubtotalLabel}</span>
                <span className="font-mono-data text-[#F2F0FA]">
                  {formatCurrency(totals.subtotal)}
                </span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-300">
                  <span>Хөнгөлөлт ({totals.appliedPromoCode})</span>
                  <span className="font-mono-data">
                    -{formatCurrency(totals.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#9B9BC2]">
                <span>{siteContent.cartShippingLabel}</span>
                <span className="font-mono-data text-[#F2F0FA]">
                  {totals.shippingFee === 0
                    ? siteContent.cartFreeShippingLabel
                    : formatCurrency(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[rgba(132,124,250,0.14)] pt-2 text-sm font-semibold text-[#F2F0FA]">
                <span>{siteContent.cartTotalLabel}</span>
                <span className="font-mono-data text-[#A9A0FF]">
                  {formatCurrency(totals.total)}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="mt-4 w-full rounded-md bg-[#8E82FA] py-3 text-xs font-semibold tracking-wide text-[#04030D] hover:bg-[#B8B0FF] transition-colors cursor-pointer"
              >
                {siteContent.cartProceedBtn}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCheckoutSubmit()}
                className="mt-4 w-full rounded-md bg-[#8E82FA] py-3 text-xs font-semibold tracking-wide text-[#04030D] hover:bg-[#B8B0FF] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Захиалгыг бүртгэж байна...' : 'Шилжүүлгийн захиалга илгээх'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
