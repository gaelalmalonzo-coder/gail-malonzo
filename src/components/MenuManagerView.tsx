import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  HardDriveDownload,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_MENU_ITEMS } from '../data/defaultMenu';
import { compressMenuImageFile } from '../lib/imageUtils';
import type {
  Ingredient,
  MenuCategory,
  MenuItem,
  PresetMenuCategory,
  ProductRecipe,
  RecipeIngredient,
} from '../types/pos';

interface MenuManagerViewProps {
  items: MenuItem[];
  ingredients: Ingredient[];
  recipes: ProductRecipe[];
  isAdmin: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSaveCatalog: (nextItems: MenuItem[]) => Promise<void>;
  onSaveRecipes: (nextRecipes: ProductRecipe[]) => Promise<void>;
  openAddSignal?: number;
  onOpenBackup?: () => void;
}

const PRESET_CATEGORIES: PresetMenuCategory[] = [
  'Combos & Meals',
  'Spag & Burgers',
  'Rice & Turk Rice',
  'Toast B1G1',
  'Milky & Drinks',
];

const AVAILABLE_IMAGES = Array.from(new Set(DEFAULT_MENU_ITEMS.map((i) => i.image)));

interface PictureSelectorProps {
  value: string;
  onChange: (nextUrl: string) => void;
}

function PictureSelector({ value, onChange }: PictureSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showGallery, setShowGallery] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const compressed = await compressMenuImageFile(file);
      onChange(compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="w-28 h-21 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
          <img
            src={value}
            alt="Menu preview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Processing...' : 'Upload Photo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGallery((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#C81E1E]" />
              <span>{showGallery ? 'Hide Store Photos' : 'Choose Store Photo'}</span>
            </button>
          </div>

          <input
            type="text"
            value={value.startsWith('data:') ? '' : value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              value.startsWith('data:')
                ? 'Custom uploaded photo active (or paste image URL to replace)'
                : 'Or paste image URL (/assets/menu/... or https://...)'
            }
            className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
          />

          {uploadError && <p className="text-xs font-medium text-[#C81E1E]">{uploadError}</p>}
        </div>
      </div>

      {showGallery && (
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-[11px] font-semibold text-slate-500 mb-2">
            Select a Pepper Spot picture
          </p>
          <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 max-h-48 overflow-y-auto pr-1">
            {AVAILABLE_IMAGES.map((imgPath) => {
              const selected = value === imgPath;
              return (
                <button
                  key={imgPath}
                  type="button"
                  onClick={() => {
                    onChange(imgPath);
                    setShowGallery(false);
                  }}
                  title={imgPath.replace('/assets/menu/', '').replace('.jpg', '').replace(/_/g, ' ')}
                  className={`relative aspect-[4/3] rounded-md overflow-hidden border-2 transition-all cursor-pointer ${
                    selected
                      ? 'border-[#C81E1E] ring-2 ring-[#C81E1E]/30'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <img
                    src={imgPath}
                    alt={imgPath}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {selected && (
                    <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#C81E1E] text-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface RecipeLinkPickerProps {
  ingredients: Ingredient[];
  selectedMap: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
}

function RecipeLinkPicker({ ingredients, selectedMap, onChange }: RecipeLinkPickerProps) {
  const [expanded, setExpanded] = useState(Object.keys(selectedMap).length > 0);
  const [search, setSearch] = useState('');

  const selectedCount = Object.values(selectedMap).filter((q) => q > 0).length;

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...ingredients]
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter(
        (ing) =>
          !q || ing.name.toLowerCase().includes(q) || ing.category.toLowerCase().includes(q)
      );
  }, [ingredients, search]);

  const toggleIngredient = (ingId: string, checked: boolean) => {
    const next = { ...selectedMap };
    if (checked) {
      next[ingId] = next[ingId] && next[ingId] > 0 ? next[ingId] : 1;
    } else {
      delete next[ingId];
    }
    onChange(next);
  };

  const updateQty = (ingId: string, raw: string) => {
    const parsed = Math.max(0.1, Number.parseFloat(raw) || 0.1);
    onChange({
      ...selectedMap,
      [ingId]: Number(parsed.toFixed(2)),
    });
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-slate-50/70 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-100/70 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-500" />
          )}
          <span className="text-xs font-bold text-slate-800">
            Ingredients Deducted Per 1 Sold (Optional)
          </span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            · {selectedCount} linked
          </span>
        </div>
        <span className="text-[11px] font-semibold text-slate-600">
          {expanded ? 'Hide' : 'Select Ingredients'}
        </span>
      </button>

      {expanded && (
        <div className="p-3 border-t border-slate-200 bg-white space-y-2.5">
          {ingredients.length === 0 ? (
            <p className="text-xs text-slate-500">
              No stock ingredients added yet. You can add ingredients in the Stock tab anytime.
            </p>
          ) : (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter ingredients to link..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                />
              </div>

              <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {filteredIngredients.map((ing) => {
                  const qty = selectedMap[ing.id];
                  const isLinked = typeof qty === 'number' && qty > 0;
                  return (
                    <div
                      key={ing.id}
                      className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                        isLinked ? 'bg-red-50/40' : ''
                      }`}
                    >
                      <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isLinked}
                          onChange={(e) => toggleIngredient(ing.id, e.target.checked)}
                          className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E] cursor-pointer"
                        />
                        <span className="font-semibold text-slate-800 truncate">{ing.name}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          ({ing.currentStock} {ing.unit} left)
                        </span>
                      </label>

                      {isLinked && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min="0.1"
                            step="0.5"
                            value={qty}
                            onChange={(e) => updateQty(ing.id, e.target.value)}
                            aria-label={`Qty of ${ing.name} per 1 sold`}
                            className="w-16 px-2 py-1 text-right font-mono font-bold tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                          />
                          <span className="text-[11px] text-slate-500 w-10 truncate">
                            {ing.unit}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function buildRecipeMapForItem(recipes: ProductRecipe[], itemId: string): Record<string, number> {
  const found = recipes.find((r) => r.itemId === itemId);
  if (!found) return {};
  const map: Record<string, number> = {};
  for (const ri of found.ingredients) {
    if (ri.ingredientId && ri.qty > 0) {
      map[ri.ingredientId] = ri.qty;
    }
  }
  return map;
}

function mapToRecipeIngredients(map: Record<string, number>): RecipeIngredient[] {
  return Object.entries(map)
    .filter(([ingredientId, qty]) => Boolean(ingredientId) && Number(qty) > 0)
    .map(([ingredientId, qty]) => ({
      ingredientId,
      qty: Number(Number(qty).toFixed(2)),
    }));
}

export function MenuManagerView({
  items,
  ingredients,
  recipes,
  isAdmin,
  isSignedIn,
  onSignIn,
  onSaveCatalog,
  onSaveRecipes,
  openAddSignal,
  onOpenBackup,
}: MenuManagerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MenuCategory>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>('Combos & Meals');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [badge, setBadge] = useState('');
  const [image, setImage] = useState(AVAILABLE_IMAGES[0]);
  const [addAvailable, setAddAvailable] = useState(true);
  const [hasDrinkChoice, setHasDrinkChoice] = useState(false);
  const [addRecipeMap, setAddRecipeMap] = useState<Record<string, number>>({});

  // Edit Item Modal State
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<MenuCategory>('Combos & Meals');
  const [editPrice, setEditPrice] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editBadge, setEditBadge] = useState('');
  const [editImage, setEditImage] = useState('');
  const [editAvailable, setEditAvailable] = useState(true);
  const [editDrinkChoice, setEditDrinkChoice] = useState(false);
  const [editRecipeMap, setEditRecipeMap] = useState<Record<string, number>>({});

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showUnavailableSection, setShowUnavailableSection] = useState(false);

  useEffect(() => {
    if (openAddSignal && openAddSignal > 0 && isAdmin) {
      setShowAddForm(true);
    }
  }, [openAddSignal, isAdmin]);

  const availableCategories = useMemo(() => {
    const merged: MenuCategory[] = [...PRESET_CATEGORIES];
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
      .filter((item) => categoryFilter === 'All' || item.category === categoryFilter)
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [items, categoryFilter, searchQuery]);

  const availableItems = useMemo(
    () => filteredItems.filter((item) => item.available),
    [filteredItems]
  );
  const unavailableItems = useMemo(
    () => filteredItems.filter((item) => !item.available),
    [filteredItems]
  );

  const openEditModal = (item: MenuItem) => {
    if (!isAdmin) return;
    setSaveError(null);
    setEditingItem(item);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditPrice(String(item.price));
    setEditDescription(item.description);
    setEditBadge(item.badge || '');
    setEditImage(item.image);
    setEditAvailable(item.available);
    setEditDrinkChoice(Boolean(item.hasDrinkChoice));
    setEditRecipeMap(buildRecipeMapForItem(recipes, item.id));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editingItem) return;
    const cleanName = editName.trim();
    if (!cleanName) return;

    const cleanCategory =
      String(editCategory || 'Combos & Meals').trim().slice(0, 60) || 'Combos & Meals';

    setSaving(true);
    setSaveError(null);
    try {
      const parsedPrice = Math.max(0, Number.parseFloat(editPrice) || 0);
      const next = items.map((item) =>
        item.id === editingItem.id
          ? {
              ...item,
              name: cleanName.slice(0, 100),
              category: cleanCategory,
              price: parsedPrice,
              description: editDescription.trim().slice(0, 240),
              badge: editBadge.trim() ? editBadge.trim().slice(0, 40) : undefined,
              image: editImage.trim() || item.image,
              available: editAvailable,
              hasDrinkChoice: editDrinkChoice,
            }
          : item
      );
      await onSaveCatalog(next);

      const cleanRecipeRows = mapToRecipeIngredients(editRecipeMap);
      const existingRecipe = recipes.find((r) => r.itemId === editingItem.id);
      const hadRows = existingRecipe ? existingRecipe.ingredients.length > 0 : false;
      if (cleanRecipeRows.length > 0 || hadRows) {
        const nowMs = Date.now();
        const nextRecipes = existingRecipe
          ? recipes.map((r) =>
              r.itemId === editingItem.id
                ? { itemId: editingItem.id, ingredients: cleanRecipeRows, updatedAtMs: nowMs }
                : r
            )
          : [
              ...recipes,
              { itemId: editingItem.id, ingredients: cleanRecipeRows, updatedAtMs: nowMs },
            ];
        await onSaveRecipes(nextRecipes);
      }

      setEditingItem(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save menu changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async (id: string) => {
    if (!isAdmin) return;
    setSaveError(null);
    try {
      const next = items.map((item) =>
        item.id === id ? { ...item, available: !item.available } : item
      );
      await onSaveCatalog(next);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update availability.');
    }
  };

  const handlePriceUpdate = async (id: string, newPriceStr: string) => {
    if (!isAdmin) return;
    setSaveError(null);
    try {
      const parsed = Math.max(0, Number.parseFloat(newPriceStr) || 0);
      const next = items.map((item) => (item.id === id ? { ...item, price: parsed } : item));
      await onSaveCatalog(next);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update price.');
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!isAdmin) return;
    setSaving(true);
    setSaveError(null);
    try {
      const next = items.filter((item) => item.id !== id);
      await onSaveCatalog(next);
      if (recipes.some((r) => r.itemId === id)) {
        await onSaveRecipes(recipes.filter((r) => r.itemId !== id));
      }
      setSelectedIds((prev) => prev.filter((sid) => sid !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete item.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchDelete = async () => {
    if (!isAdmin || selectedIds.length === 0) return;
    setSaving(true);
    setSaveError(null);
    try {
      const idSet = new Set(selectedIds);
      const next = items.filter((item) => !idSet.has(item.id));
      await onSaveCatalog(next);
      if (recipes.some((r) => idSet.has(r.itemId))) {
        await onSaveRecipes(recipes.filter((r) => !idSet.has(r.itemId)));
      }
      setSelectedIds([]);
      setConfirmBatchDelete(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete selected items.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = name.trim();
    const numPrice = Math.max(0, Number.parseFloat(price) || 0);
    if (!cleanName) return;

    const cleanCategory =
      String(category || 'Combos & Meals').trim().slice(0, 60) || 'Combos & Meals';
    const newId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const maxSort = items.reduce(
      (max, item, idx) =>
        Math.max(max, Number.isFinite(item.sortOrder) ? item.sortOrder : (idx + 1) * 10),
      0
    );

    setSaving(true);
    setSaveError(null);
    try {
      const newItem: MenuItem = {
        id: newId,
        name: cleanName.slice(0, 100),
        category: cleanCategory,
        price: numPrice,
        description: description.trim().slice(0, 240) || 'Store menu product',
        badge: badge.trim() ? badge.trim().slice(0, 40) : undefined,
        image: image.trim() || AVAILABLE_IMAGES[0],
        hasDrinkChoice,
        available: addAvailable,
        sortOrder: maxSort + 10,
      };
      await onSaveCatalog([...items, newItem]);

      const recipeIngredients = mapToRecipeIngredients(addRecipeMap);
      if (recipeIngredients.length > 0) {
        const nextRecipes: ProductRecipe[] = [
          ...recipes,
          { itemId: newId, ingredients: recipeIngredients, updatedAtMs: Date.now() },
        ];
        await onSaveRecipes(nextRecipes);
      }

      setName('');
      setPrice('');
      setDescription('');
      setBadge('');
      setAddAvailable(true);
      setHasDrinkChoice(false);
      setAddRecipeMap({});
      setShowAddForm(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to add product.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!isAdmin) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveCatalog(DEFAULT_MENU_ITEMS);
      setSelectedIds([]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to restore default menu.');
    } finally {
      setSaving(false);
    }
  };

  const renderMenuRows = (list: MenuItem[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {isAdmin && <th className="py-3 pl-4 pr-2 w-8"></th>}
            <th className="py-3 px-4">Product & Picture</th>
            <th className="py-3 px-4">Category</th>
            <th className="py-3 px-4 text-right">Price (₱)</th>
            <th className="py-3 px-4 text-right">Availability</th>
            {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {list.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            return (
              <tr key={item.id} className={`hover:bg-slate-50/60 ${isChecked ? 'bg-red-50/40' : ''}`}>
                {isAdmin && (
                  <td className="py-2.5 pl-4 pr-2 align-middle">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelect(item.id)}
                      aria-label={`Select ${item.name}`}
                      className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E] cursor-pointer"
                    />
                  </td>
                )}
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => openEditModal(item)}
                      title={isAdmin ? 'Click to edit details or change picture' : item.name}
                      className={`relative w-14 h-10 rounded-md overflow-hidden border border-slate-200 shrink-0 ${
                        isAdmin ? 'cursor-pointer group' : 'cursor-default'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${
                          item.available ? '' : 'grayscale opacity-75'
                        }`}
                      />
                    </button>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        {item.name}
                        {item.badge ? (
                          <span className="font-normal text-slate-500"> · {item.badge}</span>
                        ) : null}
                      </p>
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
                      key={`${item.id}-${item.price}`}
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
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1">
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
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-5">
      <datalist id="menu-category-suggestions">
        {availableCategories.map((cat) => (
          <option key={cat} value={cat} />
        ))}
      </datalist>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Menu &amp; Product Manager
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? 'Admin access active · Add new products, edit details, change photos, or link ingredients'
              : 'Read-only view · Only the store Admin can add, edit, or delete menu products'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <HardDriveDownload className="w-3.5 h-3.5 text-[#C81E1E]" />
                <span>Backup Setup</span>
              </button>
            )}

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
              <span>Add New Product</span>
            </button>
          </div>
        )}
      </div>

      {saveError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-900">
          <span>{saveError}</span>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {!isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            <Lock className="w-4 h-4 text-[#C81E1E] shrink-0" />
            <span>
              {isSignedIn
                ? 'Signed in as Cashier. Only the store Admin can add products, change pictures, prices, or delete food items.'
                : 'Sign in with your Admin Google account to add products, edit details, or delete items.'}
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

      {/* Search, Category Filter & Batch Delete Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(['All', ...availableCategories] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu product to edit..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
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

          {isAdmin && selectedIds.length > 0 && (
            confirmBatchDelete ? (
              <div className="inline-flex items-center gap-1.5 bg-white border border-red-200 rounded-lg px-2.5 py-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleBatchDelete}
                  className="px-2.5 py-1 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded cursor-pointer whitespace-nowrap"
                >
                  Delete {selectedIds.length} Selected
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBatchDelete(false)}
                  className="px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBatchDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Add New Product Form */}
      {isAdmin && showAddForm && (
        <form
          onSubmit={handleAddItem}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Add New Product</h2>
              <p className="text-[11px] text-slate-500">
                Create a new menu product with custom category, photo, and optional stock ingredients
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close new product form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Spicy Chicken Wrap"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category (Pick or Type Custom)
              </label>
              <input
                type="text"
                required
                maxLength={60}
                list="menu-category-suggestions"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Select or type category..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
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
                className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Short Description
              </label>
              <input
                type="text"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Included sides or flavor details"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Highlight Tag (Optional)
              </label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="e.g., Best Seller, New"
                maxLength={40}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Product Picture
            </label>
            <PictureSelector value={image} onChange={setImage} />
          </div>

          <RecipeLinkPicker
            ingredients={ingredients}
            selectedMap={addRecipeMap}
            onChange={setAddRecipeMap}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addAvailable}
                  onChange={(e) => setAddAvailable(e.target.checked)}
                  className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E]"
                />
                <span>Available for sale right away</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasDrinkChoice}
                  onChange={(e) => setHasDrinkChoice(e.target.checked)}
                  className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E]"
                />
                <span>Prompt cashier for combo drink choice</span>
              </label>
            </div>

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
                {saving ? 'Saving...' : 'Save New Product'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Available Items Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Available Menu Products ({availableItems.length})
          </h2>
          {isAdmin && selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Clear selection ({selectedIds.length})
            </button>
          )}
        </div>
        {availableItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No active products match. Expand Not Available Food below, clear filters, or add a new
            product.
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
                No unavailable food items match your current filter.
              </div>
            ) : (
              renderMenuRows(unavailableItems)
            )}
          </div>
        )}
      </div>

      {/* Edit Details & Picture Modal */}
      {isAdmin && editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Menu Details</h3>
                <p className="text-xs text-slate-500">
                  Update item name, category, price, ingredients, availability, or picture
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close edit modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price (₱)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category (Pick or Type Custom)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    list="menu-category-suggestions"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    placeholder="Select or type category..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Highlight Tag (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={editBadge}
                    onChange={(e) => setEditBadge(e.target.value)}
                    placeholder="e.g., Best Seller, Popular"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Product Picture
                </label>
                <PictureSelector value={editImage} onChange={setEditImage} />
              </div>

              <RecipeLinkPicker
                ingredients={ingredients}
                selectedMap={editRecipeMap}
                onChange={setEditRecipeMap}
              />

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editAvailable}
                    onChange={(e) => setEditAvailable(e.target.checked)}
                    className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E]"
                  />
                  <span>Available for sale</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editDrinkChoice}
                    onChange={(e) => setEditDrinkChoice(e.target.checked)}
                    className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E]"
                  />
                  <span>Prompt cashier for combo drink choice</span>
                </label>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    await handleDeleteItem(editingItem.id);
                    setEditingItem(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C81E1E] hover:bg-red-50 rounded-lg border border-red-200 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete This Item</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
