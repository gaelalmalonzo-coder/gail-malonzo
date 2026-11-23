import { useEffect, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import { generateReceiptPng } from '../lib/receiptCanvas';
import type { PosOrder } from '../types/pos';

interface ReceiptModalProps {
  order: PosOrder | null;
  storeBranch: string;
  isSavedOnline: boolean;
  onClose: () => void;
}

export function ReceiptModal({
  order,
  storeBranch,
  isSavedOnline,
  onClose,
}: ReceiptModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDownloaded(false);
    setCopied(false);
    setPreviewPngUrl(null);
    if (order) {
      generateReceiptPng(order, storeBranch)
        .then((url) => {
          if (active) setPreviewPngUrl(url);
        })
        .catch(() => {
          // DOM receipt remains visible as primary preview
        });
    }
    return () => {
      active = false;
    };
  }, [order, storeBranch]);

  if (!order) return null;

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const dataUrl = previewPngUrl || (await generateReceiptPng(order, storeBranch));
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `PepperSpot-${order.receiptNumber}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2500);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyText = async () => {
    const lines = [
      `PEPPER SPOT — ${storeBranch.toUpperCase()}`,
      `Receipt: ${order.receiptNumber}`,
      `Date: ${new Date(order.createdAtMs).toLocaleString('en-PH')}`,
      `Type: ${order.orderType.toUpperCase()} · Cashier: ${order.cashierName}`,
      ...(order.customerName ? [`Customer: ${order.customerName}`] : []),
      ...(order.deliveryNote ? [`Delivery Area: ${order.deliveryNote}`] : []),
      '--------------------------------',
      ...order.items.map(
        (i) =>
          `${i.qty}x ${i.name}${i.variant ? ` (${i.variant})` : ''} — ₱${(
            i.price * i.qty
          ).toLocaleString('en-PH')}`
      ),
      '--------------------------------',
      `Subtotal: ₱${order.subtotal.toLocaleString('en-PH')}`,
      `Delivery Fee: ₱${order.deliveryFee.toLocaleString('en-PH')}`,
      ...(order.discount > 0 ? [`Discount: -₱${order.discount.toLocaleString('en-PH')}`] : []),
      `TOTAL: ₱${order.total.toLocaleString('en-PH')}`,
      `Payment: ${order.paymentMethod.toUpperCase()}`,
      ...(order.paymentMethod === 'cash'
        ? [
            `Cash: ₱${order.cashReceived.toLocaleString('en-PH')} · Change: ₱${order.changeDue.toLocaleString('en-PH')}`,
          ]
        : []),
      'Thank you for ordering from Pepper Spot!',
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-slate-100 border border-slate-200 rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Picture Receipt</h3>
            <p className="text-xs text-slate-500">
              {order.receiptNumber} ·{' '}
              {isSavedOnline ? 'Synced to store team' : 'Local preview (sign in to sync)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close receipt modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Receipt Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
          <div
            id="printable-receipt"
            className="bg-white w-full max-w-[400px] border border-slate-200 rounded-xl overflow-hidden shadow-sm"
          >
            <div className="h-2 bg-[#C81E1E]" />

            <div className="p-5 space-y-4">
              {/* Store Picture Logo */}
              <div className="text-center space-y-2">
                <div className="mx-auto w-44 h-28 rounded-xl overflow-hidden border border-amber-200 bg-amber-50">
                  <img
                    src="/assets/menu/logo_bagong_silangan.jpg"
                    alt="Pepper Spot Bagong Silangan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h4 className="text-lg font-extrabold text-slate-900">Pepper Spot</h4>
                  <p className="text-xs text-slate-500">
                    {storeBranch} · Official Store Receipt
                  </p>
                </div>
              </div>

              {/* Meta Details */}
              <div className="border-t border-b border-dashed border-slate-200 py-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt No.</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {order.receiptNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date & Time</span>
                  <span className="font-mono text-slate-800">
                    {new Date(order.createdAtMs).toLocaleString('en-PH', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Type</span>
                  <span className="font-semibold text-slate-900 uppercase">
                    {order.orderType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Cashier</span>
                  <span className="font-medium text-slate-900">{order.cashierName}</span>
                </div>
                {order.customerName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Customer</span>
                    <span className="font-medium text-slate-900">{order.customerName}</span>
                  </div>
                )}
                {order.deliveryNote && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Delivery Area</span>
                    <span className="font-medium text-slate-900 text-right">
                      {order.deliveryNote}
                    </span>
                  </div>
                )}
                {order.notes && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Notes</span>
                    <span className="font-medium text-slate-900 text-right">{order.notes}</span>
                  </div>
                )}
              </div>

              {/* Items WITH Pictures */}
              <div className="space-y-2.5">
                <div className="flex justify-between text-[11px] font-bold text-slate-500 tracking-wide">
                  <span>ORDERED ITEMS</span>
                  <span>AMOUNT</span>
                </div>

                <div className="space-y-2.5">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.itemId}-${idx}`}
                      className="flex items-center gap-2.5"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-9 rounded-md object-cover border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900 leading-tight truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {item.qty} × ₱{item.price.toLocaleString('en-PH')}
                          {item.variant ? ` · ${item.variant}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums shrink-0">
                        ₱{(item.price * item.qty).toLocaleString('en-PH')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Summary */}
              <div className="border-t border-dashed border-slate-200 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono font-medium tabular-nums">
                    ₱{order.subtotal.toLocaleString('en-PH')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee (Manual)</span>
                  <span className="font-mono font-medium tabular-nums">
                    ₱{order.deliveryFee.toLocaleString('en-PH')}
                  </span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono font-medium tabular-nums">
                      -₱{order.discount.toLocaleString('en-PH')}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-baseline pt-2 border-t border-slate-900 text-slate-900">
                  <span className="text-sm font-extrabold">GRAND TOTAL</span>
                  <span className="font-mono text-lg font-extrabold text-[#C81E1E] tabular-nums">
                    ₱{order.total.toLocaleString('en-PH')}
                  </span>
                </div>

                <div className="flex justify-between text-slate-600 pt-1">
                  <span>Payment Method</span>
                  <span className="font-mono font-semibold text-slate-900 uppercase">
                    {order.paymentMethod}
                  </span>
                </div>
                {order.paymentMethod === 'cash' && (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>Cash Received</span>
                      <span className="font-mono tabular-nums">
                        ₱{order.cashReceived.toLocaleString('en-PH')}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Change Due</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        ₱{order.changeDue.toLocaleString('en-PH')}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="pt-2 text-center border-t border-slate-100">
                <p className="text-xs font-bold text-slate-900">
                  Thank you for ordering from Pepper Spot!
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Freshly Made · Budget Friendly · Deliciously Satisfying
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="bg-white px-4 py-3.5 border-t border-slate-200 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading}
            className="flex-1 min-w-[170px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
          >
            {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>
              {downloading
                ? 'Rendering Image...'
                : downloaded
                  ? 'Downloaded PNG!'
                  : 'Download Picture (PNG)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
