import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Image as ImageIcon, Plus, Search, Utensils, X } from 'lucide-react';
import { DRINK_CHOICES } from '../data/defaultMenu';
import type { MenuCategory, MenuItem, PresetMenuCategory } from '../types/pos';

interface MenuGridProps {
  items: MenuItem[];
  onAddItem: (item: MenuItem, variant?: string) => void;
  storeBranch: string;
  sellablePortionsByItem?: Record<string, number | null>;
  isAdmin?: boolean;
  onQuickAddProduct?: () => void;
}

const PRESET_CATEGORIES: PresetMenuCategory[] = [
  'Combos & Meals',
  'Spag & Burgers',
  'Rice & Turk Rice',
  'Toast B1G1',
  'Milky & Drinks',
];

const ORIGINAL_POSTERS = [
  { label: 'Main Combos & Spag', src: '/assets/aistudio/3_2b00ebdf.jpg' },
  { label: 'Bagong Silangan Menu 1', src: '/assets/aistudio/1_2288205c.jpg' },
  { label: 'Bagong Silangan Menu 2', src: '/assets/aistudio/2_2ef30465.jpg' },
  { label: 'Toast & Korean Milky', src: '/assets/aistudio/ChatGPT_Image_Aug_8__2026__01_55_53_PM_2d3ff72e.png' },
];

export function MenuGrid({
  items,
  onAddItem,
  storeBranch,
  sellablePortionsByItem,
  isAdmin,
  onQuickAddProduct,
}: MenuGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [drinkPickerItem, setDrinkPickerItem] = useState<MenuItem | null>(null);
  const [showPostersModal, setShowPostersModal] = useState(false);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const categories = useMemo<('All' | MenuCategory)[]>(() => {
    const merged: ('All' | MenuCategory)[] = ['All', ...PRESET_CATEGORIES];
    for (const item of items) {
      const cat = String(item.category || '').trim();
      if (cat && !merged.includes(cat)) {
        merged.push(cat);
      }
    }
    return merged;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => item.available)
      .filter((item) => selectedCategory === 'All' || item.category === selectedCategory)
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [items, selectedCategory, searchQuery]);

  const unavailableItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => !item.available)
      .filter((item) => selectedCategory === 'All' || item.category === selectedCategory)
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [items, selectedCategory, searchQuery]);

  const handleCardClick = (item: MenuItem) => {
    if (!item.available) return;
    if (item.hasDrinkChoice) {
      setDrinkPickerItem(item);
    } else {
      onAddItem(item);
    }
  };

  return (
    <div className="space-y-5">
      {/* Workspace Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {storeBranch} Menu
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {filteredItems.length} available items · Tap any dish to add to receipt
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search burger, toast, combo..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E] focus:border-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowPostersModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#C81E1E]" />
            <span>Menu Posters</span>
          </button>

          {isAdmin && onQuickAddProduct && (
            <button
              type="button"
              onClick={onQuickAddProduct}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Product</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Category Segmented Bar */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
        {categories.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Available Product Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">No available menu items match</p>
          <p className="text-xs text-slate-500">
            Clear the search filter or select All categories to view available Pepper Spot dishes.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
            className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#B91C1C] transition-colors cursor-pointer"
          >
            Show All Items
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredItems.map((item) => {
            const hasFailed = failedImages[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleCardClick(item)}
                className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-150 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
              >
                <div className="aspect-[4/3] w-full bg-amber-50/60 overflow-hidden relative">
                  {hasFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-orange-100 text-amber-800 p-3 text-center">
                      <Utensils className="w-6 h-6 mb-1 opacity-70" />
                      <span className="text-xs font-semibold line-clamp-1">{item.name}</span>
                    </div>
                  ) : (
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-150"
                    />
                  )}
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {item.category}
                      {item.badge ? ` · ${item.badge}` : ''}
                      {sellablePortionsByItem &&
                      typeof sellablePortionsByItem[item.id] === 'number' &&
                      (sellablePortionsByItem[item.id] as number) <= 5 ? (
                        <span
                          className={
                            (sellablePortionsByItem[item.id] as number) <= 0
                              ? ' text-[#DC2626] font-semibold'
                              : ' text-[#D97706] font-semibold'
                          }
                        >
                          {(sellablePortionsByItem[item.id] as number) <= 0
                            ? ' · 0 ing. left'
                            : ` · ${sellablePortionsByItem[item.id]} left`}
                        </span>
                      ) : null}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug mt-0.5 line-clamp-2">
                      {item.name}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="font-mono text-sm font-bold text-[#C81E1E] tabular-nums">
                      ₱{item.price.toLocaleString('en-PH')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 group-hover:text-[#C81E1E] transition-colors">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Collapsible Not Available Food Section */}
      {unavailableItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowUnavailable((prev) => !prev)}
            aria-expanded={showUnavailable}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              {showUnavailable ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
              <span className="text-xs sm:text-sm font-bold text-slate-800">
                Not Available Food ({unavailableItems.length})
              </span>
              <span className="text-xs text-slate-500 hidden sm:inline">
                · Temporarily sold out items
              </span>
            </div>
            <span className="text-xs font-semibold text-slate-600">
              {showUnavailable ? 'Hide' : 'Show'}
            </span>
          </button>

          {showUnavailable && (
            <div className="p-4 pt-2 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {unavailableItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden opacity-75 flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover grayscale"
                    />
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.category} · Not Available
                      </p>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-600 leading-snug mt-0.5 line-clamp-2">
                        {item.name}
                      </h3>
                    </div>
                    <p className="font-mono text-xs font-semibold text-slate-500 tabular-nums pt-1 border-t border-slate-200">
                      ₱{item.price.toLocaleString('en-PH')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Drink Choice Picker Modal for Combos */}
      {drinkPickerItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Combo Drink Selection</p>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {drinkPickerItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDrinkPickerItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {DRINK_CHOICES.map((drink) => (
                <button
                  key={drink}
                  type="button"
                  onClick={() => {
                    onAddItem(drinkPickerItem, drink);
                    setDrinkPickerItem(null);
                  }}
                  className="px-4 py-3 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg hover:bg-[#C81E1E] hover:text-white hover:border-[#C81E1E] transition-colors cursor-pointer"
                >
                  {drink}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onAddItem(drinkPickerItem, 'Iced Tea');
                setDrinkPickerItem(null);
              }}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Default to Iced Tea
            </button>
          </div>
        </div>
      )}

      {/* Original Uploaded Menu Posters Modal */}
      {showPostersModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Pepper Spot Reference Menu Posters
              </h3>
              <button
                type="button"
                onClick={() => setShowPostersModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ORIGINAL_POSTERS.map((poster) => (
                <div key={poster.src} className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">{poster.label}</p>
                  <img
                    src={poster.src}
                    alt={poster.label}
                    referrerPolicy="no-referrer"
                    className="w-full rounded-lg border border-slate-200"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
