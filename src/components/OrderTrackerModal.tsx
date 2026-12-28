import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Package,
  Search,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import type { Order, OrderStatus, PublicOrderStatus, SiteContent } from '../types/store';
import { lookupOrdersByPhonePublic } from '../services/firestoreService';
import {
  buildOrderItemsSummary,
  formatCurrency,
  formatOrderCountdown,
  getOrderStatusLabel,
  matchesOrderPhone,
  normalizeLookupPhoneDigits,
} from '../utils/storeLogic';

interface OrderTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  orders: Order[];
  siteContent: SiteContent;
  onSignInGoogle: () => Promise<User | null>;
}

const STATUS_CLASS: Record<OrderStatus, string> = {
  pending_verification: 'text-amber-300',
  verified: 'text-emerald-300',
  shipped: 'text-[#A9A0FF]',
  cancelled: 'text-rose-400',
};

const STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  pending_verification: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  verified: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  shipped: 'border-[#8E82FA]/45 bg-[#8E82FA]/15 text-[#C6C0FF]',
  cancelled: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
};

function formatDateTimeMn(ms: number): string {
  try {
    return new Date(ms).toLocaleString('mn-MN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const OrderTrackerModal: React.FC<OrderTrackerModalProps> = ({
  isOpen,
  onClose,
  user,
  orders,
  siteContent,
  onSignInGoogle,
}) => {
  const [queryText, setQueryText] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState<PublicOrderStatus[]>([]);
  const [lookupFeedback, setLookupFeedback] = useState<string | null>(null);
  const [clockNowMs, setClockNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    setClockNowMs(Date.now());
    const id = window.setInterval(() => setClockNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = orders.filter((o) => matchesOrderPhone(o.customerPhone, queryText));

  const handleCrossDeviceLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupFeedback(null);
    setLookupResults([]);

    const cleanPhone = normalizeLookupPhoneDigits(lookupPhone);

    if (cleanPhone.length < 8) {
      setLookupFeedback('Бүртгүүлсэн 8 оронтой утасны дугаараа бүрэн оруулна уу.');
      return;
    }

    setLookupLoading(true);
    try {
      const res = await lookupOrdersByPhonePublic(cleanPhone);

      const mergedByOrderNumber = new Map<string, PublicOrderStatus>();
      if (res.state === 'found') {
        for (const rec of res.records) {
          mergedByOrderNumber.set(rec.orderNumber, rec);
        }
      }

      // Merge any matching orders already loaded locally or via signed-in account
      for (const o of orders) {
        if (normalizeLookupPhoneDigits(o.customerPhone) === cleanPhone) {
          if (!mergedByOrderNumber.has(o.orderNumber)) {
            mergedByOrderNumber.set(o.orderNumber, {
              id: o.id,
              orderNumber: o.orderNumber,
              status: o.status,
              itemsCount: o.itemsCount,
              itemsSummary: buildOrderItemsSummary(o.items),
              total: o.total,
              paymentExpiresAt: o.paymentExpiresAt,
              createdAtMs: o.createdAtMs,
              updatedAtMs: o.updatedAtMs,
            });
          }
        }
      }

      const combined = Array.from(mergedByOrderNumber.values()).sort(
        (a, b) => b.createdAtMs - a.createdAtMs
      );

      if (combined.length > 0) {
        setLookupResults(combined);
        return;
      }

      if (res.state === 'rules_pending') {
        setLookupFeedback(
          'Өөр төхөөрөмжөөс хайх холболт одоогоор идэвхжиж байна. Түр хүлээгээд дахин оролдоно уу.'
        );
      } else if (res.state === 'invalid_input') {
        setLookupFeedback('8 оронтой утасны дугаараа зөв оруулна уу.');
      } else {
        setLookupFeedback(
          'Энэ утасны дугаар дээр бүртгэлтэй захиалга олдсонгүй. Дугаараа шалгаад дахин оролдоно уу.'
        );
      }
    } catch {
      setLookupFeedback('Хайлт хийхэд алдаа гарлаа. Түр хүлээгээд дахин оролдоно уу.');
    } finally {
      setLookupLoading(false);
    }
  };

  const renderStatusSteps = (status: OrderStatus) => {
    if (status === 'cancelled') {
      return (
        <div className="mt-3 flex items-center gap-2 rounded border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
          <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>Энэ захиалга цуцлагдсан байна.</span>
        </div>
      );
    }

    const activeStep =
      status === 'shipped' ? 2 : status === 'verified' ? 1 : 0;

    const steps = [
      { label: 'Бүртгэгдсэн', icon: Clock },
      { label: 'Баталгаажсан', icon: CheckCircle2 },
      { label: 'Илгээгдсэн', icon: Truck },
    ];

    return (
      <div className="mt-3.5 grid grid-cols-3 gap-2">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const reached = idx <= activeStep;
          const current = idx === activeStep;
          return (
            <div
              key={step.label}
              className={`flex items-center gap-1.5 rounded border px-2.5 py-2 text-[11px] font-medium transition-colors ${
                current
                  ? 'border-[#8E82FA]/60 bg-[#8E82FA]/15 text-[#F2F0FA]'
                  : reached
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-[rgba(132,124,250,0.14)] bg-[#09081B] text-[#7878A4]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{step.label}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracker-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[rgba(132,124,250,0.24)] bg-[#09081B] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(132,124,250,0.16)] px-6 py-4">
          <div>
            <h2 id="tracker-title" className="font-display text-xl font-semibold text-[#F2F0FA]">
              {siteContent.trackerTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#9B9BC2]">
              {user
                ? `Firebase бүртгэлтэй холбогдсон: ${user.email}`
                : 'Аль ч төхөөрөмжөөс зөвхөн утасны дугаараа оруулан захиалгаа шалгаарай'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Захиалга хянагч хаах"
            className="rounded p-1.5 text-[#9B9BC2] hover:text-[#F2F0FA] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Cross-device phone-only order status lookup */}
          <section className="rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C6C0FF]">
                  Утасны дугаараар захиалга шалгах (аль ч төхөөрөмжөөс)
                </h3>
                <p className="mt-1 text-xs text-[#9B9BC2]">
                  Захиалга өгөхдөө оруулсан 8 оронтой утасны дугаараа бичээд бүх захиалгынхаа төлвийг шалгаарай.
                </p>
              </div>
              <Package className="h-4 w-4 shrink-0 text-[#8E82FA]" aria-hidden="true" />
            </div>

            <form
              onSubmit={(e) => void handleCrossDeviceLookup(e)}
              className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto]"
            >
              <div>
                <label htmlFor="lookup-phone" className="sr-only">
                  Утасны дугаар
                </label>
                <input
                  id="lookup-phone"
                  type="tel"
                  inputMode="tel"
                  value={lookupPhone}
                  onChange={(e) => {
                    setLookupPhone(e.target.value);
                    if (lookupFeedback) setLookupFeedback(null);
                  }}
                  placeholder="Утасны дугаар (ж.нь: 99112233)"
                  className="font-mono-data w-full rounded border border-[rgba(132,124,250,0.22)] bg-[#09081B] px-3 py-2 text-xs text-[#F2F0FA] placeholder-[#7878A4] focus:border-[#8E82FA] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={lookupLoading}
                className="inline-flex items-center justify-center gap-1.5 rounded bg-[#8E82FA] px-5 py-2 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                {lookupLoading ? 'Шалгаж байна...' : 'Шалгах'}
              </button>
            </form>

            {lookupFeedback && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-xs text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{lookupFeedback}</span>
              </div>
            )}

            {lookupResults.length > 0 && (
              <div className="mt-3.5 space-y-3">
                <p className="text-[11px] font-medium text-[#9B9BC2]">
                  Нийт {lookupResults.length} захиалга олдлоо
                </p>
                {lookupResults.map((record) => (
                  <div
                    key={record.orderNumber}
                    className="rounded-md border border-[rgba(132,124,250,0.3)] bg-[#09081B] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-data text-sm font-semibold text-[#F2F0FA]">
                          {record.orderNumber}
                        </span>
                        <span className="text-xs text-[#9B9BC2]">
                          · {record.itemsCount} ширхэг
                        </span>
                      </div>
                      <span
                        className={`rounded border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASS[record.status]}`}
                      >
                        {getOrderStatusLabel(record.status, siteContent)}
                      </span>
                    </div>

                    {renderStatusSteps(record.status)}

                    {record.status === 'pending_verification' &&
                      record.paymentExpiresAt &&
                      (() => {
                        const cd = formatOrderCountdown(record.paymentExpiresAt, clockNowMs);
                        if (!cd) return null;
                        return (
                          <div
                            className={`mt-2.5 flex items-center justify-between gap-2 rounded border px-3 py-1.5 text-[11px] ${
                              cd.expired
                                ? 'border-rose-500/35 bg-rose-950/30 text-rose-200'
                                : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {cd.expired
                                  ? 'Төлбөрийн хугацаа дууссан'
                                  : 'Нөөц хадгалах хугацаа'}
                              </span>
                            </span>
                            <span className="font-mono-data font-semibold">{cd.label}</span>
                          </div>
                        );
                      })()}

                    {record.itemsSummary.length > 0 && (
                      <ul className="mt-3 space-y-1 border-t border-[rgba(132,124,250,0.14)] pt-2.5 text-xs text-[#C6C0FF]">
                        {record.itemsSummary.map((line, i) => (
                          <li key={`${record.orderNumber}-${i}`} className="flex items-center justify-between gap-2">
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(132,124,250,0.14)] pt-2.5 text-xs">
                      <span className="text-[#9B9BC2]">
                        Сүүлд шинэчлэгдсэн:{' '}
                        <span className="font-mono-data text-[#D8D4F2]">
                          {formatDateTimeMn(record.updatedAtMs)}
                        </span>
                      </span>
                      <span className="font-mono-data text-sm font-semibold text-[#F2F0FA]">
                        {formatCurrency(record.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Signed-in account / current-device orders */}
          <section className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9B9BC2]">
                {user ? 'Миний бүртгэлтэй захиалгууд' : 'Энэ төхөөрөмжийн захиалгууд'}
              </h3>

              {!user && (
                <button
                  type="button"
                  onClick={() => void onSignInGoogle()}
                  className="rounded border border-[rgba(132,124,250,0.35)] bg-[#100F28] px-3.5 py-1.5 text-xs font-semibold text-[#C6C0FF] hover:border-[#8E82FA] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {siteContent.trackerLoginBtn}
                </button>
              )}
            </div>

            {orders.length > 0 && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9B9BC2]"
                  aria-hidden="true"
                />
                <label htmlFor="tracker-search" className="sr-only">
                  Утасны дугаараар шүүх
                </label>
                <input
                  id="tracker-search"
                  type="tel"
                  inputMode="tel"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder={siteContent.trackerSearchPlaceholder}
                  className="w-full rounded border border-[rgba(132,124,250,0.2)] bg-[#050512] py-2 pl-9 pr-3 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none"
                />
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="rounded border border-[rgba(132,124,250,0.16)] bg-[#050512] p-6 text-center">
                <p className="text-sm font-medium text-[#F2F0FA]">{siteContent.trackerEmptyTitle}</p>
                <p className="mt-1 text-xs text-[#9B9BC2]">
                  {user
                    ? siteContent.trackerEmptyBody
                    : 'Дээрх хэсэгт утасны дугаараа оруулан аль ч төхөөрөмжөөс шалгах эсвэл Google бүртгэлээрээ нэвтэрнэ үү.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((order) => (
                  <div
                    key={order.id}
                    className="rounded border border-[rgba(132,124,250,0.18)] bg-[#050512] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono-data font-semibold text-[#F2F0FA]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true" className="text-[#9B9BC2]">
                          ·
                        </span>
                        <span className="font-mono-data text-[#9B9BC2]">
                          Утас: {order.customerPhone}
                        </span>
                      </div>
                      <span className={`text-xs font-semibold ${STATUS_CLASS[order.status]}`}>
                        {getOrderStatusLabel(order.status, siteContent)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9B9BC2]">
                      <span>
                        {order.customerName} · {order.itemsCount} ширхэг · {order.senderBankName}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {order.promoCode &&
                          typeof order.discountAmount === 'number' &&
                          order.discountAmount > 0 && (
                            <span className="font-mono-data rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] text-emerald-300">
                              {order.promoCode} (-{formatCurrency(order.discountAmount)})
                            </span>
                          )}
                        <span className="font-mono-data font-semibold text-[#F2F0FA]">
                          {formatCurrency(order.total)}
                        </span>
                      </div>
                    </div>
                    {order.status === 'pending_verification' &&
                      order.paymentExpiresAt &&
                      (() => {
                        const cd = formatOrderCountdown(order.paymentExpiresAt, clockNowMs);
                        if (!cd) return null;
                        return (
                          <div
                            className={`mt-2.5 flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
                              cd.expired
                                ? 'border-rose-500/35 bg-rose-950/30 text-rose-200'
                                : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>
                                {cd.expired
                                  ? 'Төлбөрийн хугацаа дууссан'
                                  : 'Нөөц хадгалах үлдсэн хугацаа'}
                              </span>
                            </span>
                            <span className="font-mono-data font-semibold">{cd.label}</span>
                          </div>
                        );
                      })()}
                    {order.adminNotes && (
                      <p className="mt-2 border-t border-[rgba(132,124,250,0.12)] pt-2 text-xs text-[#A9A0FF]">
                        Админы тэмдэглэл: {order.adminNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
