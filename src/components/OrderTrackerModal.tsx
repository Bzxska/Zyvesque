import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { Search, X } from 'lucide-react';
import type { Order, OrderStatus, SiteContent } from '../types/store';
import { formatCurrency, getOrderStatusLabel, matchesOrderPhone } from '../utils/storeLogic';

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

export const OrderTrackerModal: React.FC<OrderTrackerModalProps> = ({
  isOpen,
  onClose,
  user,
  orders,
  siteContent,
  onSignInGoogle,
}) => {
  const [queryText, setQueryText] = useState('');

  if (!isOpen) return null;

  const filtered = orders.filter((o) => matchesOrderPhone(o.customerPhone, queryText));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracker-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[rgba(132,124,250,0.24)] bg-[#09081B] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgba(132,124,250,0.16)] px-6 py-4">
          <div>
            <h2 id="tracker-title" className="font-display text-xl font-semibold text-[#F2F0FA]">
              {siteContent.trackerTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#9B9BC2]">
              {user
                ? `Firebase бүртгэлтэй холбогдсон: ${user.email}`
                : siteContent.trackerGuestSubtitle}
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

        <div className="border-b border-[rgba(132,124,250,0.14)] px-6 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9B9BC2]"
                aria-hidden="true"
              />
              <label htmlFor="tracker-search" className="sr-only">
                Утасны дугаараар хайх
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

            {!user && (
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                className="rounded bg-[#8E82FA] px-4 py-2 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {siteContent.trackerLoginBtn}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="rounded border border-[rgba(132,124,250,0.16)] bg-[#050512] p-8 text-center">
              <p className="text-sm font-medium text-[#F2F0FA]">{siteContent.trackerEmptyTitle}</p>
              <p className="mt-1 text-xs text-[#9B9BC2]">
                {siteContent.trackerEmptyBody}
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
                  {order.adminNotes && (
                    <p className="mt-2 border-t border-[rgba(132,124,250,0.12)] pt-2 text-xs text-[#A9A0FF]">
                      Админы тэмдэглэл: {order.adminNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
