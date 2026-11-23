import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Lock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_MENU_ITEMS } from '../data/defaultMenu';
import type { MenuCategory, MenuItem } from '../types/pos';

interface MenuManagerViewProps {
  items: MenuItem[];
  isAdmin: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSaveCatalog: (nextItems: MenuItem[]) => Promise<void>;
}

const CATEGORIES: MenuCategory[] = [
  'Combos & Meals',
  'Spag & Burgers',
  'Rice & Turk Rice',
  'Toast B1G1',
  'Milky & Drinks',
];

const AVAILABLE_IMAGES = Array.from(new Set(DEFAULT_MENU_ITEMS.map((i) => i.image)));

export function MenuManagerView({
  items,
  isAdmin,
  isSignedIn,
  onSignIn,
  onSaveCatalog,
}: MenuManagerViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>('Combos & Meals');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(AVAILABLE_IMAGES[0]);
  const [hasDrinkChoice, setHasDrinkChoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showUnavailableSection, setShowUnavailableSection] = useState(false);

  const availableItems = useMemo(
    () => items.filter((item) => item.available),
    [items]
  );
  const unavailableItems = useMemo(
    () => items.filter((item) => !item.available),
    [items]
  );

  const handleToggleAvailable = async (id: string) => {
    if (!isAdmin) return;
    const next = items.map((item) =>
      item.id === id ? { ...item, available: !item.available } : item
    );
    await onSaveCatalog(next);
  };

  const handlePriceUpdate = async (id: string, newPriceStr: string) => {
    if (!isAdmin) return;
    const parsed = Math.max(0, Number.parseFloat(newPriceStr) || 0);
    const next = items.map((item) => (item.id === id ? { ...item, price: parsed } : item));
    await onSaveCatalog(next);
  };

  const handleDeleteItem = async (id: string) => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const next = items.filter((item) => item.id !== id);
      await onSaveCatalog(next);
      setConfirmDeleteId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = name.trim();
    const numPrice = Math.max(0, Number.parseFloat(price) || 0);
    if (!cleanName) return;

    setSaving(true);
    try {
      const newItem: MenuItem = {
        id: `custom-${Date.now()}`,
        name: cleanName.slice(0, 100),
        category,
        price: numPrice,
        description: description.trim().slice(0, 240) || 'Custom store item',
        image,
        hasDrinkChoice,
        available: true,
        sortOrder: items.length * 10 + 10,
      };
      await onSaveCatalog([...items, newItem]);
      setName('');
      setPrice('');
      setDescription('');
      setHasDrinkChoice(false);
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      await onSaveCatalog(DEFAULT_MENU_ITEMS);
    } finally {
      setSaving(false);
    }
  };

  const renderMenuRows = (list: MenuItem[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            <th className="py-3 px-4">Item</th>
            <th className="py-3 px-4">Category</th>
            <th className="py-3 px-4 text-right">Price (₱)</th>
            <th className="py-3 px-4 text-right">Availability</th>
            {isAdmin && <th className="py-3 px-4 text-right">Delete</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {list.map((item) => (
            <tr key={item.id} className="hover:bg-slate-50/60">
              <td className="py-2.5 px-4">
                <div className="flex items-center gap-3">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className={`w-12 h-9 rounded-md object-cover border border-slate-200 shrink-0 ${
                      item.available ? '' : 'grayscale opacity-75'
                    }`}
                  />
                  <div>
                    <p className="font-bold text-slate-900">{item.name}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {item.description}
                    </p>
                  </div>
                </div>
              </td>
              <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{item.category}</td>
              <td className="py-2.5 px-4 text-right">
                {isAdmin ? (
                  <input
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={item.price}
                    onBlur={(e) => {
                      if (Number(e.target.value) !== item.price) {
                        handlePriceUpdate(item.id, e.target.value);
                      }
                    }}
                    className="w-20 px-2 py-1 text-right font-mono font-bold tabular-nums border border-slate-200 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                ) : (
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    ₱{item.price.toLocaleString('en-PH')}
                  </span>
                )}
              </td>
              <td className="py-2.5 px-4 text-right">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => handleToggleAvailable(item.id)}
                    className={`px-3 py-1 text-[11px] font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                      item.available
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {item.available ? 'Available' : 'Not Available'}
                  </button>
                ) : (
                  <span
                    className={`text-[11px] font-semibold ${
                      item.available ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {item.available ? 'Available' : 'Not Available'}
                  </span>
                )}
              </td>
              {isAdmin && (
                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                  {confirmDeleteId === item.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteItem(item.id)}
                        className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#C81E1E] hover:bg-red-50 rounded border border-slate-200 transition-colors cursor-pointer"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Menu & Price Manager
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? 'Admin access active · Edit prices, toggle availability, or delete items'
              : 'Read-only view · Only the store Admin can edit or delete menu items'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Default Menu</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Menu Item</span>
            </button>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            <Lock className="w-4 h-4 text-[#C81E1E] shrink-0" />
            <span>
              {isSignedIn
                ? 'Signed in as Cashier. Only the store Admin can change prices, availability, or delete food items.'
                : 'Sign in with your Admin Google account to edit prices, mark food unavailable, or delete items.'}
            </span>
          </div>
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Sign In
            </button>
          )}
        </div>
      )}

      {isAdmin && showAddForm && (
        <form
          onSubmit={handleAddItem}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">New Menu Item</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Spicy Chicken Wrap"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MenuCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Price (₱)</label>
              <input
                type="number"
                required
                min="0"
                step="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="99"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Short Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Included sides or flavor details"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Item Picture
              </label>
              <div className="flex items-center gap-3">
                <img
                  src={image}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="w-12 h-9 rounded object-cover border border-slate-200 shrink-0"
                />
                <select
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                >
                  {AVAILABLE_IMAGES.map((imgPath) => (
                    <option key={imgPath} value={imgPath}>
                      {imgPath.replace('/assets/menu/', '').replace('.jpg', '').replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDrinkChoice}
                onChange={(e) => setHasDrinkChoice(e.target.checked)}
                className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E]"
              />
              <span>Prompt cashier to choose drink (Iced Tea / Chocolate / Taro / Latte)</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Available Items Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Available Menu Items ({availableItems.length})
          </h2>
        </div>
        {availableItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No active items right now. Expand Not Available Food below or add a new item.
          </div>
        ) : (
          renderMenuRows(availableItems)
        )}
      </div>

      {/* Collapsible Not Available Food Section */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowUnavailableSection((prev) => !prev)}
          aria-expanded={showUnavailableSection}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            {showUnavailableSection ? (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500" />
            )}
            <span className="text-sm font-bold text-slate-900">
              Not Available Food ({unavailableItems.length})
            </span>
            <span className="text-xs text-slate-500">
              · Sold out items hidden from active register
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-600">
            {showUnavailableSection ? 'Collapse' : 'Expand'}
          </span>
        </button>

        {showUnavailableSection && (
          <div className="border-t border-slate-200">
            {unavailableItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                All menu items are currently available.
              </div>
            ) : (
              renderMenuRows(unavailableItems)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
