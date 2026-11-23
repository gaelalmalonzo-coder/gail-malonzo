import { Minus, Plus, Receipt, Trash2, Truck } from 'lucide-react';
import type { CartItem, OrderType, PaymentMethod } from '../types/pos';

interface OrderPanelProps {
  cart: CartItem[];
  orderType: OrderType;
  onOrderTypeChange: (type: OrderType) => void;
  customerName: string;
  onCustomerNameChange: (val: string) => void;
  deliveryNote: string;
  onDeliveryNoteChange: (val: string) => void;
  deliveryFeeInput: string;
  onDeliveryFeeInputChange: (val: string) => void;
  discountInput: string;
  onDiscountInputChange: (val: string) => void;
  notes: string;
  onNotesChange: (val: string) => void;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  cashReceivedInput: string;
  onCashReceivedInputChange: (val: string) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onSubmitOrder: () => void;
  isSubmitting: boolean;
}

const DELIVERY_PRESETS = [0, 25, 35, 49, 65];
const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'gcash', label: 'GCash' },
  { id: 'maya', label: 'Maya' },
  { id: 'cod', label: 'COD' },
  { id: 'bank', label: 'Bank' },
];

export function OrderPanel({
  cart,
  orderType,
  onOrderTypeChange,
  customerName,
  onCustomerNameChange,
  deliveryNote,
  onDeliveryNoteChange,
  deliveryFeeInput,
  onDeliveryFeeInputChange,
  discountInput,
  onDiscountInputChange,
  notes,
  onNotesChange,
  paymentMethod,
  onPaymentMethodChange,
  cashReceivedInput,
  onCashReceivedInputChange,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSubmitOrder,
  isSubmitting,
}: OrderPanelProps) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = Math.max(0, Number.parseFloat(deliveryFeeInput) || 0);
  const discount = Math.max(0, Number.parseFloat(discountInput) || 0);
  const total = Math.max(0, subtotal + deliveryFee - discount);
  const cashReceived = Math.max(0, Number.parseFloat(cashReceivedInput) || 0);
  const changeDue = paymentMethod === 'cash' ? Math.max(0, cashReceived - total) : 0;

  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <aside className="bg-white border border-slate-200 rounded-xl flex flex-col lg:sticky lg:top-[73px] lg:max-h-[calc(100vh-92px)] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Current Order</h2>
          <p className="text-xs text-slate-500">
            {itemCount} {itemCount === 1 ? 'item' : 'items'} · Picture Receipt Ready
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className="text-xs font-semibold text-slate-500 hover:text-[#C81E1E] transition-colors cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Order Type Segmented Control */}
      <div className="px-4 pt-3 pb-2">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {(['dine-in', 'takeout', 'delivery'] as OrderType[]).map((type) => {
            const active = orderType === type;
            const label =
              type === 'dine-in' ? 'Dine-In' : type === 'takeout' ? 'Takeout' : 'Delivery';
            return (
              <button
                key={type}
                type="button"
                onClick={() => onOrderTypeChange(type)}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Cart Items + Customer Details */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3">
        {/* Customer & Delivery Note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          <input
            type="text"
            value={customerName}
            onChange={(e) => onCustomerNameChange(e.target.value)}
            placeholder="Customer name (optional)"
            maxLength={100}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] focus:bg-white"
          />
          {orderType === 'delivery' && (
            <input
              type="text"
              value={deliveryNote}
              onChange={(e) => onDeliveryNoteChange(e.target.value)}
              placeholder="Delivery area / street / rider note"
              maxLength={200}
              className="w-full px-3 py-1.5 text-xs bg-amber-50/70 border border-amber-200 rounded-lg text-slate-900 placeholder:text-amber-700/70 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] focus:bg-white"
            />
          )}
        </div>

        {/* Cart List */}
        {cart.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
            <p className="text-sm font-semibold text-slate-700">Order is empty</p>
            <p className="text-xs text-slate-500 mt-1">
              Select dishes from the Pepper Spot menu to build a receipt.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {cart.map((item) => (
              <div key={item.cartKey} className="py-2.5 flex items-center gap-2.5">
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-9 rounded-md object-cover border border-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                    ₱{item.price}
                    {item.variant ? ` · ${item.variant}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.cartKey, -1)}
                    className="w-6 h-6 flex items-center justify-center rounded border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                    aria-label={`Decrease quantity of ${item.name}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-mono font-bold tabular-nums text-slate-900">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.cartKey, 1)}
                    className="w-6 h-6 flex items-center justify-center rounded border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                    aria-label={`Increase quantity of ${item.name}`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <div className="text-right shrink-0 w-14">
                  <p className="text-xs font-mono font-bold tabular-nums text-slate-900">
                    ₱{(item.price * item.qty).toLocaleString('en-PH')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveItem(item.cartKey)}
                  className="p-1 text-slate-400 hover:text-[#C81E1E] cursor-pointer shrink-0"
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pricing, Manual Delivery Fee & Payment Footer */}
      <div className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-3">
        {/* Manual Delivery Fee Control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="manual-delivery-fee"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              <Truck className="w-3.5 h-3.5 text-[#C81E1E]" />
              <span>Delivery Fee (Manual)</span>
            </label>
            <div className="relative w-28">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                ₱
              </span>
              <input
                id="manual-delivery-fee"
                type="number"
                min="0"
                step="1"
                value={deliveryFeeInput}
                onChange={(e) => onDeliveryFeeInputChange(e.target.value)}
                placeholder="0"
                className="w-full pl-6 pr-2.5 py-1 text-right text-xs font-mono font-bold tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>
          </div>

          <div className="flex items-center gap-1">
            {DELIVERY_PRESETS.map((preset) => {
              const isSelected = deliveryFee === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onDeliveryFeeInputChange(String(preset))}
                  className={`flex-1 py-1 text-[11px] font-mono font-semibold rounded border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  ₱{preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Discount & Notes */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="order-discount" className="block text-[11px] font-medium text-slate-500 mb-0.5">
              Discount (₱)
            </label>
            <input
              id="order-discount"
              type="number"
              min="0"
              step="1"
              value={discountInput}
              onChange={(e) => onDiscountInputChange(e.target.value)}
              placeholder="0"
              className="w-full px-2.5 py-1 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
          </div>
          <div>
            <label htmlFor="order-notes" className="block text-[11px] font-medium text-slate-500 mb-0.5">
              Kitchen / Order Note
            </label>
            <input
              id="order-notes"
              type="text"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="No ice, extra gravy..."
              maxLength={300}
              className="w-full px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
          </div>
        </div>

        {/* Payment Method & Cash Tendered */}
        <div className="space-y-2">
          <div className="grid grid-cols-5 gap-1">
            {PAYMENT_METHODS.map((pm) => {
              const active = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => onPaymentMethodChange(pm.id)}
                  className={`py-1.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C81E1E] text-white border-[#C81E1E]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {pm.label}
                </button>
              );
            })}
          </div>

          {paymentMethod === 'cash' && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {[100, 200, 500, 1000].map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => onCashReceivedInputChange(String(bill))}
                    className="px-2 py-1 text-[11px] font-mono font-semibold bg-white border border-slate-200 rounded hover:border-slate-400 text-slate-700 cursor-pointer"
                  >
                    ₱{bill}
                  </button>
                ))}
              </div>
              <div className="relative w-28">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-500">
                  Cash
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={cashReceivedInput}
                  onChange={(e) => onCashReceivedInputChange(e.target.value)}
                  placeholder={String(total)}
                  className="w-full pl-10 pr-2 py-1 text-right text-xs font-mono font-bold tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Totals Summary */}
        <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono font-medium tabular-nums">
              ₱{subtotal.toLocaleString('en-PH')}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Delivery Fee</span>
            <span className="font-mono font-medium tabular-nums">
              ₱{deliveryFee.toLocaleString('en-PH')}
            </span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="font-mono font-medium tabular-nums">
                -₱{discount.toLocaleString('en-PH')}
              </span>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-1 text-slate-900">
            <span className="text-sm font-bold">Total</span>
            <span className="font-mono text-lg font-extrabold text-[#C81E1E] tabular-nums">
              ₱{total.toLocaleString('en-PH')}
            </span>
          </div>
          {paymentMethod === 'cash' && cashReceived > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Change Due</span>
              <span className="font-mono font-semibold tabular-nums">
                ₱{changeDue.toLocaleString('en-PH')}
              </span>
            </div>
          )}
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onSubmitOrder}
          disabled={cart.length === 0 || isSubmitting}
          className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 text-sm font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
        >
          <Receipt className="w-4 h-4" />
          <span>{isSubmitting ? 'Saving Order...' : 'Generate Picture Receipt'}</span>
        </button>
      </div>
    </aside>
  );
}
