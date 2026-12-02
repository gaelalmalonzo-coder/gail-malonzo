import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Layers,
  List,
  Lock,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import {
  computeOrderIngredientDeltas,
  computeSellablePortions,
  DEFAULT_INGREDIENTS,
  DEFAULT_RECIPES,
} from '../data/defaultInventory';
import type {
  Ingredient,
  IngredientCategory,
  MenuCategory,
  MenuItem,
  PosOrder,
  ProductRecipe,
  RecipeIngredient,
  StockMovement,
} from '../types/pos';

interface StockViewProps {
  ingredients: Ingredient[];
  recipes: ProductRecipe[];
  movements: StockMovement[];
  menuItems: MenuItem[];
  orders: PosOrder[];
  isAdmin: boolean;
  isSignedIn: boolean;
  actorName: string;
  onSignIn: () => void;
  onSaveStock: (
    nextIngredients: Ingredient[],
    nextMovements: StockMovement[]
  ) => Promise<void>;
  onSaveRecipes: (nextRecipes: ProductRecipe[]) => Promise<void>;
}

type StockSubTab = 'ingredients' | 'recipes' | 'history';
type StockHealthFilter = 'all' | 'alerts' | 'due' | 'healthy';
type StockLayoutMode = 'grouped' | 'flat';

const PRESET_INGREDIENT_CATEGORIES: string[] = [
  'Proteins & Meats',
  'Breads & Wraps',
  'Rice & Pasta',
  'Sides & Sauces',
  'Toast Fillings',
  'Drinks & Cups',
];

const UNIT_PRESETS = [
  'pcs',
  'packs',
  'cups',
  'servings',
  'kg',
  'g',
  'ml',
  'L',
  'bottles',
  'boxes',
  'slices',
  'scoops',
];

const MENU_CATEGORIES: MenuCategory[] = [
  'Combos & Meals',
  'Spag & Burgers',
  'Rice & Turk Rice',
  'Toast B1G1',
  'Milky & Drinks',
];

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toLocalIsoDate(d);
}

function formatDateTimeShort(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  const dt = new Date(ms);
  const datePart = dt.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
  });
  const timePart = dt.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function formatIsoDateLabel(iso?: string): string {
  if (!iso) return 'Not set';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getDateUrgency(
  nextUpdateDate: string | undefined,
  todayIso: string
): 'overdue' | 'today' | 'scheduled' | 'none' {
  if (!nextUpdateDate) return 'none';
  if (nextUpdateDate < todayIso) return 'overdue';
  if (nextUpdateDate === todayIso) return 'today';
  return 'scheduled';
}

export function StockView({
  ingredients,
  recipes,
  movements,
  menuItems,
  orders,
  isAdmin,
  isSignedIn,
  actorName,
  onSignIn,
  onSaveStock,
  onSaveRecipes,
}: StockViewProps) {
  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);

  const [subTab, setSubTab] = useState<StockSubTab>('ingredients');
  const [layoutMode, setLayoutMode] = useState<StockLayoutMode>('grouped');
  const [searchQuery, setSearchQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState<StockHealthFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | string>('All');
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState<'All' | MenuCategory>('All');
  const [historyDateFilter, setHistoryDateFilter] = useState('');

  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [showNeedsRestock, setShowNeedsRestock] = useState(true);

  const [selectedIngIds, setSelectedIngIds] = useState<string[]>([]);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [batchMoveCategory, setBatchMoveCategory] = useState('');
  const [batchNextDate, setBatchNextDate] = useState('');

  // Category Rename Inline State
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameCatDraft, setRenameCatDraft] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Add / Edit Ingredient Modal
  const [showIngredientModal, setShowIngredientModal] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [ingName, setIngName] = useState('');
  const [ingCategory, setIngCategory] = useState<IngredientCategory>('Proteins & Meats');
  const [ingUnit, setIngUnit] = useState('pcs');
  const [ingStock, setIngStock] = useState('50');
  const [ingThreshold, setIngThreshold] = useState('10');
  const [ingNextUpdateDate, setIngNextUpdateDate] = useState('');
  const [ingNotes, setIngNotes] = useState('');
  const [ingLinkedProducts, setIngLinkedProducts] = useState<Record<string, number>>({});
  const [ingModalProductSearch, setIngModalProductSearch] = useState('');
  const [confirmDeleteIngId, setConfirmDeleteIngId] = useState<string | null>(null);

  // Recipe Editor Modal
  const [editingRecipeItem, setEditingRecipeItem] = useState<MenuItem | null>(null);
  const [draftRecipeRows, setDraftRecipeRows] = useState<RecipeIngredient[]>([]);

  // Dynamically include both preset categories and any custom user categories
  const availableCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const ing of ingredients) {
      const cat = (ing.category || 'General').trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        list.push(cat);
      }
    }
    const ordered: string[] = [];
    for (const preset of PRESET_INGREDIENT_CATEGORIES) {
      if (seen.has(preset)) {
        ordered.push(preset);
        seen.delete(preset);
      }
    }
    for (const custom of list) {
      if (seen.has(custom)) {
        ordered.push(custom);
        seen.delete(custom);
      }
    }
    return ordered;
  }, [ingredients]);

  const categorySuggestions = useMemo(() => {
    const set = new Set<string>([...PRESET_INGREDIENT_CATEGORIES, ...availableCategories]);
    return Array.from(set);
  }, [availableCategories]);

  // Compute total ingredient consumption from active (non-cancelled) recorded orders
  const salesConsumptionByIng = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totals = new Map<string, number>();
    for (const order of activeOrders) {
      const deltas = computeOrderIngredientDeltas(order.items, recipes, ingredients, 'deduct');
      for (const d of deltas) {
        totals.set(d.ingredientId, (totals.get(d.ingredientId) || 0) + Math.abs(d.delta));
      }
    }
    return totals;
  }, [orders, recipes, ingredients]);

  // Count how many menu items reference each ingredient
  const usageCountByIng = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of recipes) {
      for (const ri of r.ingredients) {
        if (ri.qty > 0) {
          counts.set(ri.ingredientId, (counts.get(ri.ingredientId) || 0) + 1);
        }
      }
    }
    return counts;
  }, [recipes]);

  const metrics = useMemo(() => {
    const totalIngredients = ingredients.length;
    const lowOrOutCount = ingredients.filter(
      (i) => i.currentStock <= i.lowStockThreshold
    ).length;
    const dueOrOverdueCount = ingredients.filter((i) => {
      const urgency = getDateUrgency(i.nextUpdateDate, todayIso);
      return urgency === 'overdue' || urgency === 'today';
    }).length;
    const recipeMap = new Map(recipes.map((r) => [r.itemId, r]));
    const mappedProductsCount = menuItems.filter((item) => {
      const r = recipeMap.get(item.id);
      return r && r.ingredients.length > 0;
    }).length;
    return {
      totalIngredients,
      lowOrOutCount,
      dueOrOverdueCount,
      mappedProductsCount,
    };
  }, [ingredients, recipes, menuItems, todayIso]);

  // Priority checklist: Low/Out of stock OR scheduled update due today/overdue
  const needsAttentionList = useMemo(() => {
    return ingredients
      .filter((i) => {
        const isLowOrOut = i.currentStock <= i.lowStockThreshold;
        const urgency = getDateUrgency(i.nextUpdateDate, todayIso);
        return isLowOrOut || urgency === 'overdue' || urgency === 'today';
      })
      .sort((a, b) => {
        const aOver = getDateUrgency(a.nextUpdateDate, todayIso) === 'overdue' ? 0 : 1;
        const bOver = getDateUrgency(b.nextUpdateDate, todayIso) === 'overdue' ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return a.currentStock - b.currentStock;
      });
  }, [ingredients, todayIso]);

  const orderedIngredients = useMemo(() => {
    return [...ingredients].sort((a, b) => {
      const aOrder = Number.isFinite(a.sortOrder) ? (a.sortOrder as number) : 9999;
      const bOrder = Number.isFinite(b.sortOrder) ? (b.sortOrder as number) : 9999;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.name.localeCompare(b.name);
    });
  }, [ingredients]);

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedIngredients
      .filter((ing) => categoryFilter === 'All' || ing.category === categoryFilter)
      .filter((ing) => {
        if (healthFilter === 'alerts') return ing.currentStock <= ing.lowStockThreshold;
        if (healthFilter === 'due') {
          const u = getDateUrgency(ing.nextUpdateDate, todayIso);
          return u === 'overdue' || u === 'today';
        }
        if (healthFilter === 'healthy') return ing.currentStock > ing.lowStockThreshold;
        return true;
      })
      .filter(
        (ing) =>
          !q ||
          ing.name.toLowerCase().includes(q) ||
          ing.category.toLowerCase().includes(q) ||
          ing.unit.toLowerCase().includes(q) ||
          (ing.notes && ing.notes.toLowerCase().includes(q)) ||
          (ing.nextUpdateDate && ing.nextUpdateDate.includes(q))
      );
  }, [orderedIngredients, categoryFilter, healthFilter, searchQuery, todayIso]);

  const flatSortedIngredients = useMemo(() => {
    return [...filteredIngredients].sort((a, b) => {
      if (a.currentStock <= 0 && b.currentStock > 0) return -1;
      if (b.currentStock <= 0 && a.currentStock > 0) return 1;
      const aUrg = getDateUrgency(a.nextUpdateDate, todayIso);
      const bUrg = getDateUrgency(b.nextUpdateDate, todayIso);
      const score = (u: string) => (u === 'overdue' ? 0 : u === 'today' ? 1 : 2);
      if (score(aUrg) !== score(bUrg)) return score(aUrg) - score(bUrg);
      const aRatio = a.lowStockThreshold > 0 ? a.currentStock / a.lowStockThreshold : a.currentStock;
      const bRatio = b.lowStockThreshold > 0 ? b.currentStock / b.lowStockThreshold : b.currentStock;
      if (aRatio !== bRatio) return aRatio - bRatio;
      return a.name.localeCompare(b.name);
    });
  }, [filteredIngredients, todayIso]);

  const groupedCategories = useMemo(() => {
    const groups: {
      category: string;
      items: Ingredient[];
      lowCount: number;
      outCount: number;
      dueCount: number;
    }[] = [];

    for (const cat of availableCategories) {
      if (categoryFilter !== 'All' && categoryFilter !== cat) continue;
      const catItems = filteredIngredients.filter((ing) => (ing.category || 'General') === cat);
      if (catItems.length === 0) continue;
      const outCount = catItems.filter((i) => i.currentStock <= 0).length;
      const lowCount = catItems.filter(
        (i) => i.currentStock > 0 && i.currentStock <= i.lowStockThreshold
      ).length;
      const dueCount = catItems.filter((i) => {
        const u = getDateUrgency(i.nextUpdateDate, todayIso);
        return u === 'overdue' || u === 'today';
      }).length;
      groups.push({ category: cat, items: catItems, lowCount, outCount, dueCount });
    }
    return groups;
  }, [filteredIngredients, categoryFilter, availableCategories, todayIso]);

  const ingLookup = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const filteredMenuRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const recipeMap = new Map(recipes.map((r) => [r.itemId, r]));
    return menuItems
      .filter(
        (item) => recipeCategoryFilter === 'All' || item.category === recipeCategoryFilter
      )
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => {
        const recipe = recipeMap.get(item.id);
        const availability = computeSellablePortions(recipe, ingredients);

        // Find earliest nextUpdateDate & most recent ingredient updatedAtMs for this product
        let earliestNextDate: string | undefined;
        let earliestNextIng: Ingredient | undefined;
        let latestIngUpdateMs = recipe?.updatedAtMs || 0;

        for (const ri of recipe?.ingredients || []) {
          const ing = ingLookup.get(ri.ingredientId);
          if (!ing) continue;
          if (ing.updatedAtMs > latestIngUpdateMs) {
            latestIngUpdateMs = ing.updatedAtMs;
          }
          if (ing.nextUpdateDate) {
            if (!earliestNextDate || ing.nextUpdateDate < earliestNextDate) {
              earliestNextDate = ing.nextUpdateDate;
              earliestNextIng = ing;
            }
          }
        }

        return {
          item,
          recipe,
          availability,
          earliestNextDate,
          earliestNextIng,
          latestIngUpdateMs,
        };
      });
  }, [menuItems, recipes, ingredients, ingLookup, searchQuery, recipeCategoryFilter]);

  const availableMenuCategories = useMemo(() => {
    const merged: MenuCategory[] = [...MENU_CATEGORIES];
    for (const item of menuItems) {
      const cat = String(item.category || '').trim();
      if (cat && !merged.includes(cat)) {
        merged.push(cat);
      }
    }
    return merged;
  }, [menuItems]);

  const groupedRecipeSections = useMemo(() => {
    const sections: {
      category: MenuCategory;
      rows: typeof filteredMenuRecipes;
    }[] = [];
    for (const cat of availableMenuCategories) {
      if (recipeCategoryFilter !== 'All' && recipeCategoryFilter !== cat) continue;
      const rows = filteredMenuRecipes.filter((r) => r.item.category === cat);
      if (rows.length > 0) {
        sections.push({ category: cat, rows });
      }
    }
    return sections;
  }, [filteredMenuRecipes, recipeCategoryFilter, availableMenuCategories]);

  const filteredMovements = useMemo(() => {
    if (!historyDateFilter) return movements;
    return movements.filter(
      (m) => toLocalIsoDate(new Date(m.createdAtMs)) === historyDateFilter
    );
  }, [movements, historyDateFilter]);

  const allCollapsed = useMemo(() => {
    if (groupedCategories.length === 0) return false;
    return groupedCategories.every((g) => Boolean(collapsedCategories[g.category]));
  }, [groupedCategories, collapsedCategories]);

  const toggleAllCategories = () => {
    const nextState = !allCollapsed;
    const map: Record<string, boolean> = {};
    for (const cat of availableCategories) {
      map[cat] = nextState;
    }
    setCollapsedCategories(map);
  };

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const toggleSelectIngredient = (id: string) => {
    setSelectedIngIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openAddIngredientModal = (presetCategory?: string) => {
    if (!isAdmin) return;
    setEditingIngredient(null);
    setIngName('');
    setIngCategory(
      presetCategory ||
        (categoryFilter !== 'All' ? categoryFilter : availableCategories[0] || 'Proteins & Meats')
    );
    setIngUnit('pcs');
    setIngStock('50');
    setIngThreshold('10');
    setIngNextUpdateDate(addDaysIso(3));
    setIngNotes('');
    setIngLinkedProducts({});
    setIngModalProductSearch('');
    setSaveError(null);
    setShowIngredientModal(true);
  };

  const openEditIngredientModal = (ing: Ingredient) => {
    if (!isAdmin) return;
    setEditingIngredient(ing);
    setIngName(ing.name);
    setIngCategory(ing.category);
    setIngUnit(ing.unit);
    setIngStock(String(ing.currentStock));
    setIngThreshold(String(ing.lowStockThreshold));
    setIngNextUpdateDate(ing.nextUpdateDate || '');
    setIngNotes(ing.notes || '');
    const linked: Record<string, number> = {};
    for (const r of recipes) {
      const found = r.ingredients.find((ri) => ri.ingredientId === ing.id);
      if (found && found.qty > 0) {
        linked[r.itemId] = found.qty;
      }
    }
    setIngLinkedProducts(linked);
    setIngModalProductSearch('');
    setSaveError(null);
    setShowIngredientModal(true);
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = ingName.trim();
    if (!cleanName) return;

    const cleanCategory = ingCategory.trim().slice(0, 60) || 'General';
    const nextStockNum = Math.max(0, Number.parseFloat(ingStock) || 0);
    const nextThresholdNum = Math.max(0, Number.parseFloat(ingThreshold) || 0);
    const cleanUnit = ingUnit.trim().slice(0, 30) || 'pcs';
    const cleanNotes = ingNotes.trim().slice(0, 120);
    const cleanNextDate = ingNextUpdateDate.trim().slice(0, 20);
    const nowMs = Date.now();

    setSaving(true);
    setSaveError(null);
    try {
      let targetIngId = editingIngredient?.id || '';
      let nextIngredients: Ingredient[];
      let nextMovements = movements;

      if (editingIngredient) {
        const stockDelta = Number((nextStockNum - editingIngredient.currentStock).toFixed(2));
        nextIngredients = ingredients.map((ing) =>
          ing.id === editingIngredient.id
            ? {
                ...ing,
                name: cleanName.slice(0, 100),
                category: cleanCategory,
                unit: cleanUnit,
                currentStock: nextStockNum,
                lowStockThreshold: nextThresholdNum,
                notes: cleanNotes || undefined,
                nextUpdateDate: cleanNextDate || undefined,
                lastRestockedAtMs:
                  stockDelta > 0 ? nowMs : ing.lastRestockedAtMs,
                updatedAtMs: nowMs,
              }
            : ing
        );
        if (stockDelta !== 0) {
          const movement: StockMovement = {
            id: `mov_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
            type: stockDelta > 0 ? 'restock' : 'adjustment',
            reference: 'Manual Update',
            summary: `${cleanName}: ${stockDelta > 0 ? '+' : ''}${stockDelta} ${cleanUnit}`,
            deltas: [
              {
                ingredientId: editingIngredient.id,
                ingredientName: cleanName,
                delta: stockDelta,
                unit: cleanUnit,
              },
            ],
            actorName,
            createdAtMs: nowMs,
          };
          nextMovements = [movement, ...movements].slice(0, 40);
        }
      } else {
        targetIngId = `ing-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
        const maxSort = ingredients.reduce(
          (max, item, idx) =>
            Math.max(
              max,
              Number.isFinite(item.sortOrder) ? (item.sortOrder as number) : (idx + 1) * 10
            ),
          0
        );
        const newIng: Ingredient = {
          id: targetIngId,
          name: cleanName.slice(0, 100),
          category: cleanCategory,
          unit: cleanUnit,
          currentStock: nextStockNum,
          lowStockThreshold: nextThresholdNum,
          ...(cleanNotes ? { notes: cleanNotes } : {}),
          ...(cleanNextDate ? { nextUpdateDate: cleanNextDate } : {}),
          ...(nextStockNum > 0 ? { lastRestockedAtMs: nowMs } : {}),
          sortOrder: maxSort + 10,
          updatedAtMs: nowMs,
        };
        nextIngredients = [...ingredients, newIng];
        if (nextStockNum > 0) {
          const movement: StockMovement = {
            id: `mov_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'restock',
            reference: 'New Ingredient',
            summary: `Added ${cleanName} (${nextStockNum} ${cleanUnit})`,
            deltas: [
              {
                ingredientId: targetIngId,
                ingredientName: cleanName,
                delta: nextStockNum,
                unit: cleanUnit,
              },
            ],
            actorName,
            createdAtMs: nowMs,
          };
          nextMovements = [movement, ...movements].slice(0, 40);
        }
      }

      // Sync product recipe links edited inside the modal
      const recipeMap = new Map(
        recipes.map((r) => [r.itemId, { ingredients: r.ingredients, updatedAtMs: r.updatedAtMs }])
      );
      let recipesChanged = false;
      for (const item of menuItems) {
        const desiredQty = ingLinkedProducts[item.id];
        const existingEntry = recipeMap.get(item.id) || { ingredients: [] };
        const existingRows = existingEntry.ingredients;
        const existingRow = existingRows.find((ri) => ri.ingredientId === targetIngId);

        if (desiredQty && desiredQty > 0) {
          if (!existingRow || existingRow.qty !== desiredQty) {
            recipesChanged = true;
            const filtered = existingRows.filter((ri) => ri.ingredientId !== targetIngId);
            recipeMap.set(item.id, {
              ingredients: [...filtered, { ingredientId: targetIngId, qty: desiredQty }],
              updatedAtMs: nowMs,
            });
          }
        } else if (existingRow) {
          recipesChanged = true;
          recipeMap.set(item.id, {
            ingredients: existingRows.filter((ri) => ri.ingredientId !== targetIngId),
            updatedAtMs: nowMs,
          });
        }
      }

      await onSaveStock(nextIngredients, nextMovements);
      if (recipesChanged) {
        const nextRecipes: ProductRecipe[] = Array.from(recipeMap.entries()).map(
          ([itemId, val]) => ({
            itemId,
            ingredients: val.ingredients,
            updatedAtMs: val.updatedAtMs,
          })
        );
        await onSaveRecipes(nextRecipes);
      }

      setShowIngredientModal(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save ingredient.');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineStockChange = async (ing: Ingredient, rawVal: string) => {
    if (!isAdmin) return;
    const parsed = Math.max(0, Number.parseFloat(rawVal));
    if (!Number.isFinite(parsed) || parsed === ing.currentStock) return;
    const nowMs = Date.now();
    const delta = Number((parsed - ing.currentStock).toFixed(2));
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((item) =>
        item.id === ing.id
          ? {
              ...item,
              currentStock: parsed,
              lastRestockedAtMs: delta > 0 ? nowMs : item.lastRestockedAtMs,
              updatedAtMs: nowMs,
            }
          : item
      );
      const movement: StockMovement = {
        id: `mov_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        type: delta > 0 ? 'restock' : 'adjustment',
        reference: 'Stock Count',
        summary: `${ing.name}: ${delta > 0 ? '+' : ''}${delta} ${ing.unit} (set to ${parsed})`,
        deltas: [
          {
            ingredientId: ing.id,
            ingredientName: ing.name,
            delta,
            unit: ing.unit,
          },
        ],
        actorName,
        createdAtMs: nowMs,
      };
      await onSaveStock(nextIngredients, [movement, ...movements].slice(0, 40));
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update stock count.');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineNextDateChange = async (ing: Ingredient, nextDate: string) => {
    if (!isAdmin) return;
    const cleanDate = nextDate.trim().slice(0, 20);
    if ((ing.nextUpdateDate || '') === cleanDate) return;
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((item) =>
        item.id === ing.id
          ? {
              ...item,
              nextUpdateDate: cleanDate || undefined,
              updatedAtMs: Date.now(),
            }
          : item
      );
      await onSaveStock(nextIngredients, movements);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update scheduled date.');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineThresholdChange = async (ing: Ingredient, rawVal: string) => {
    if (!isAdmin) return;
    const parsed = Math.max(0, Number.parseFloat(rawVal));
    if (!Number.isFinite(parsed) || parsed === ing.lowStockThreshold) return;
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((item) =>
        item.id === ing.id
          ? { ...item, lowStockThreshold: parsed, updatedAtMs: Date.now() }
          : item
      );
      await onSaveStock(nextIngredients, movements);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update alert level.');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveWithinCategory = async (
    ing: Ingredient,
    categoryItems: Ingredient[],
    direction: 'up' | 'down'
  ) => {
    if (!isAdmin) return;
    const idx = categoryItems.findIndex((i) => i.id === ing.id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= categoryItems.length) return;

    const reorderedCat = [...categoryItems];
    const [moved] = reorderedCat.splice(idx, 1);
    reorderedCat.splice(targetIdx, 0, moved);

    const catRank = new Map<string, number>();
    reorderedCat.forEach((item, pos) => {
      catRank.set(item.id, pos);
    });

    const catIndex = Math.max(0, availableCategories.indexOf(ing.category));
    const catOrderBase = (catIndex + 1) * 1000;

    const nextIngredients = orderedIngredients.map((item, globalIdx) => {
      if (item.category === ing.category && catRank.has(item.id)) {
        return {
          ...item,
          sortOrder: catOrderBase + (catRank.get(item.id) as number) * 10,
        };
      }
      return {
        ...item,
        sortOrder: Number.isFinite(item.sortOrder)
          ? (item.sortOrder as number)
          : (globalIdx + 1) * 10,
      };
    });

    setSaving(true);
    setSaveError(null);
    try {
      await onSaveStock(nextIngredients, movements);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to reorder ingredient.');
    } finally {
      setSaving(false);
    }
  };

  const handleRenameCategorySubmit = async (oldCategory: string) => {
    if (!isAdmin) return;
    const nextCat = renameCatDraft.trim().slice(0, 60);
    if (!nextCat || nextCat === oldCategory) {
      setRenamingCategory(null);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((ing) =>
        ing.category === oldCategory ? { ...ing, category: nextCat, updatedAtMs: Date.now() } : ing
      );
      await onSaveStock(nextIngredients, movements);
      if (categoryFilter === oldCategory) {
        setCategoryFilter(nextCat);
      }
      setRenamingCategory(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to rename category.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchMoveCategory = async () => {
    if (!isAdmin || selectedIngIds.length === 0) return;
    const nextCat = batchMoveCategory.trim().slice(0, 60);
    if (!nextCat) return;

    const idSet = new Set(selectedIngIds);
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((ing) =>
        idSet.has(ing.id) ? { ...ing, category: nextCat, updatedAtMs: Date.now() } : ing
      );
      await onSaveStock(nextIngredients, movements);
      setSelectedIngIds([]);
      setBatchMoveCategory('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to move selected ingredients.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchSetNextDate = async () => {
    if (!isAdmin || selectedIngIds.length === 0 || !batchNextDate) return;
    const idSet = new Set(selectedIngIds);
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((ing) =>
        idSet.has(ing.id)
          ? { ...ing, nextUpdateDate: batchNextDate, updatedAtMs: Date.now() }
          : ing
      );
      await onSaveStock(nextIngredients, movements);
      setSelectedIngIds([]);
      setBatchNextDate('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to set scheduled update date.');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchDeleteIngredients = async () => {
    if (!isAdmin || selectedIngIds.length === 0) return;
    const idSet = new Set(selectedIngIds);
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.filter((i) => !idSet.has(i.id));
      const nextRecipes = recipes.map((r) => ({
        ...r,
        ingredients: r.ingredients.filter((ri) => !idSet.has(ri.ingredientId)),
      }));
      await onSaveStock(nextIngredients, movements);
      await onSaveRecipes(nextRecipes);
      setSelectedIngIds([]);
      setConfirmBatchDelete(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete selected ingredients.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearAllCustom = async () => {
    if (!isAdmin) return;
    setSaving(true);
    setSaveError(null);
    try {
      const nextRecipes = recipes.map((r) => ({ ...r, ingredients: [] }));
      await onSaveStock([], movements);
      await onSaveRecipes(nextRecipes);
      setSelectedIngIds([]);
      setCategoryFilter('All');
      setConfirmClearAll(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to clear ingredients.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRestock = async (ing: Ingredient, addQty: number) => {
    if (!isAdmin) return;
    const nowMs = Date.now();
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.map((item) =>
        item.id === ing.id
          ? {
              ...item,
              currentStock: Math.max(0, Number((item.currentStock + addQty).toFixed(2))),
              lastRestockedAtMs: nowMs,
              updatedAtMs: nowMs,
            }
          : item
      );
      const movement: StockMovement = {
        id: `mov_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'restock',
        reference: 'Quick Restock',
        summary: `+${addQty} ${ing.unit} ${ing.name}`,
        deltas: [
          {
            ingredientId: ing.id,
            ingredientName: ing.name,
            delta: addQty,
            unit: ing.unit,
          },
        ],
        actorName,
        createdAtMs: nowMs,
      };
      await onSaveStock(nextIngredients, [movement, ...movements].slice(0, 40));
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to restock ingredient.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIngredient = async (ingId: string) => {
    if (!isAdmin) return;
    setSaving(true);
    setSaveError(null);
    try {
      const nextIngredients = ingredients.filter((i) => i.id !== ingId);
      const nextRecipes = recipes.map((r) => ({
        ...r,
        ingredients: r.ingredients.filter((ri) => ri.ingredientId !== ingId),
      }));
      await onSaveStock(nextIngredients, movements);
      await onSaveRecipes(nextRecipes);
      setSelectedIngIds((prev) => prev.filter((id) => id !== ingId));
      setConfirmDeleteIngId(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete ingredient.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = async () => {
    if (!isAdmin) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveStock(DEFAULT_INGREDIENTS, movements);
      await onSaveRecipes(DEFAULT_RECIPES);
      setCategoryFilter('All');
      setSelectedIngIds([]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to restore default stock.');
    } finally {
      setSaving(false);
    }
  };

  const openRecipeModal = (item: MenuItem, existingRecipe?: ProductRecipe) => {
    if (!isAdmin) return;
    setEditingRecipeItem(item);
    setDraftRecipeRows(
      existingRecipe && existingRecipe.ingredients.length > 0
        ? existingRecipe.ingredients.map((ri) => ({ ...ri }))
        : orderedIngredients[0]
          ? [{ ingredientId: orderedIngredients[0].id, qty: 1 }]
          : []
    );
    setSaveError(null);
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editingRecipeItem) return;

    const merged = new Map<string, number>();
    for (const row of draftRecipeRows) {
      if (!row.ingredientId || row.qty <= 0) continue;
      merged.set(row.ingredientId, (merged.get(row.ingredientId) || 0) + Number(row.qty));
    }
    const cleanRows: RecipeIngredient[] = Array.from(merged.entries()).map(
      ([ingredientId, qty]) => ({ ingredientId, qty: Number(qty.toFixed(2)) })
    );

    const nowMs = Date.now();
    setSaving(true);
    setSaveError(null);
    try {
      const exists = recipes.some((r) => r.itemId === editingRecipeItem.id);
      const nextRecipes = exists
        ? recipes.map((r) =>
            r.itemId === editingRecipeItem.id
              ? { itemId: editingRecipeItem.id, ingredients: cleanRows, updatedAtMs: nowMs }
              : r
          )
        : [
            ...recipes,
            { itemId: editingRecipeItem.id, ingredients: cleanRows, updatedAtMs: nowMs },
          ];
      await onSaveRecipes(nextRecipes);
      setEditingRecipeItem(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save product recipe.');
    } finally {
      setSaving(false);
    }
  };

  const modalFilteredMenuItems = useMemo(() => {
    const q = ingModalProductSearch.trim().toLowerCase();
    return menuItems
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [menuItems, ingModalProductSearch]);

  const renderIngredientTable = (list: Ingredient[], allowReorder: boolean) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {isAdmin && <th className="py-2.5 pl-4 pr-2 w-8"></th>}
            <th className="py-2.5 px-4">Ingredient</th>
            <th className="py-2.5 px-4 text-right">Remaining</th>
            <th className="py-2.5 px-4 text-right">Alert At</th>
            <th className="py-2.5 px-4">Last Updated</th>
            <th className="py-2.5 px-4">Next Update Date</th>
            <th className="py-2.5 px-4">Status</th>
            {isAdmin && <th className="py-2.5 px-4 text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {list.map((ing, idx) => {
            const isOut = ing.currentStock <= 0;
            const isLow = !isOut && ing.currentStock <= ing.lowStockThreshold;
            const usedBySales = salesConsumptionByIng.get(ing.id) || 0;
            const linkedProducts = usageCountByIng.get(ing.id) || 0;
            const isSelected = selectedIngIds.includes(ing.id);
            const dateUrgency = getDateUrgency(ing.nextUpdateDate, todayIso);

            return (
              <tr
                key={ing.id}
                className={`hover:bg-slate-50/70 transition-colors ${isSelected ? 'bg-red-50/40' : ''}`}
              >
                {isAdmin && (
                  <td className="py-2.5 pl-4 pr-2 align-middle">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectIngredient(ing.id)}
                      aria-label={`Select ${ing.name}`}
                      className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E] cursor-pointer"
                    />
                  </td>
                )}

                <td className="py-2.5 px-4">
                  <p className="font-bold text-slate-900">{ing.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {layoutMode === 'flat' ? `${ing.category} · ` : ''}
                    {linkedProducts} {linkedProducts === 1 ? 'product' : 'products'}
                    {usedBySales > 0 ? ` · Sold: -${usedBySales} ${ing.unit}` : ''}
                    {ing.notes ? ` · ${ing.notes}` : ''}
                  </p>
                </td>

                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                  {isAdmin ? (
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <input
                        key={`${ing.id}-stock-${ing.currentStock}`}
                        type="number"
                        min="0"
                        step="0.5"
                        defaultValue={ing.currentStock}
                        onBlur={(e) => handleInlineStockChange(ing, e.target.value)}
                        aria-label={`Remaining stock for ${ing.name}`}
                        className={`w-18 px-2 py-1 text-right font-mono font-bold tabular-nums border rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E] ${
                          isOut
                            ? 'text-[#DC2626] border-red-200'
                            : isLow
                              ? 'text-[#D97706] border-amber-200'
                              : 'text-slate-900 border-slate-200'
                        }`}
                      />
                      <span className="text-[11px] text-slate-500 w-11 text-left truncate">
                        {ing.unit}
                      </span>
                    </div>
                  ) : (
                    <>
                      <span
                        className={`font-mono font-bold text-sm tabular-nums ${
                          isOut
                            ? 'text-[#DC2626]'
                            : isLow
                              ? 'text-[#D97706]'
                              : 'text-slate-900'
                        }`}
                      >
                        {ing.currentStock.toLocaleString('en-PH')}
                      </span>{' '}
                      <span className="text-[11px] text-slate-500">{ing.unit}</span>
                    </>
                  )}
                </td>

                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                  {isAdmin ? (
                    <input
                      key={`${ing.id}-alert-${ing.lowStockThreshold}`}
                      type="number"
                      min="0"
                      step="1"
                      defaultValue={ing.lowStockThreshold}
                      onBlur={(e) => handleInlineThresholdChange(ing, e.target.value)}
                      aria-label={`Low stock alert threshold for ${ing.name}`}
                      className="w-16 px-2 py-1 text-right font-mono tabular-nums border border-slate-200 rounded bg-white text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                    />
                  ) : (
                    <span className="font-mono tabular-nums text-slate-500">
                      {ing.lowStockThreshold} {ing.unit}
                    </span>
                  )}
                </td>

                <td className="py-2.5 px-4 whitespace-nowrap">
                  <p className="font-mono text-[11px] text-slate-700 tabular-nums">
                    {formatDateTimeShort(ing.updatedAtMs)}
                  </p>
                  {ing.lastRestockedAtMs ? (
                    <p className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                      Restocked: {formatDateTimeShort(ing.lastRestockedAtMs)}
                    </p>
                  ) : null}
                </td>

                <td className="py-2.5 px-4 whitespace-nowrap">
                  {isAdmin ? (
                    <div className="space-y-0.5">
                      <input
                        type="date"
                        value={ing.nextUpdateDate || ''}
                        onChange={(e) => handleInlineNextDateChange(ing, e.target.value)}
                        aria-label={`Next update date for ${ing.name}`}
                        className={`px-2 py-1 text-[11px] font-mono tabular-nums border rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E] ${
                          dateUrgency === 'overdue'
                            ? 'border-red-300 text-[#DC2626] font-semibold'
                            : dateUrgency === 'today'
                              ? 'border-amber-300 text-[#D97706] font-semibold'
                              : 'border-slate-200 text-slate-700'
                        }`}
                      />
                      {dateUrgency === 'overdue' && (
                        <p className="text-[10px] font-semibold text-[#DC2626]">Overdue update</p>
                      )}
                      {dateUrgency === 'today' && (
                        <p className="text-[10px] font-semibold text-[#D97706]">Update today</p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <p
                        className={`font-mono text-[11px] tabular-nums ${
                          dateUrgency === 'overdue'
                            ? 'text-[#DC2626] font-semibold'
                            : dateUrgency === 'today'
                              ? 'text-[#D97706] font-semibold'
                              : 'text-slate-600'
                        }`}
                      >
                        {formatIsoDateLabel(ing.nextUpdateDate)}
                      </p>
                      {dateUrgency === 'overdue' && (
                        <p className="text-[10px] font-semibold text-[#DC2626]">Overdue</p>
                      )}
                      {dateUrgency === 'today' && (
                        <p className="text-[10px] font-semibold text-[#D97706]">Due Today</p>
                      )}
                    </div>
                  )}
                </td>

                <td className="py-2.5 px-4 whitespace-nowrap">
                  {isOut ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Out of Stock</span>
                    </span>
                  ) : isLow ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#D97706]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Low Stock</span>
                    </span>
                  ) : dateUrgency === 'overdue' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>Update Overdue</span>
                    </span>
                  ) : dateUrgency === 'today' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#D97706]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Due Today</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>In Stock</span>
                    </span>
                  )}
                </td>

                {isAdmin && (
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {allowReorder && (
                        <>
                          <button
                            type="button"
                            disabled={saving || idx === 0}
                            onClick={() => handleMoveWithinCategory(ing, list, 'up')}
                            title="Move up"
                            aria-label={`Move ${ing.name} up`}
                            className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={saving || idx === list.length - 1}
                            onClick={() => handleMoveWithinCategory(ing, list, 'down')}
                            title="Move down"
                            aria-label={`Move ${ing.name} down`}
                            className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleQuickRestock(ing, 10)}
                        className="px-2 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition-colors cursor-pointer font-mono tabular-nums"
                        title={`Add +10 ${ing.unit}`}
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleQuickRestock(ing, 25)}
                        className="px-2 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition-colors cursor-pointer font-mono tabular-nums"
                        title={`Add +25 ${ing.unit}`}
                      >
                        +25
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditIngredientModal(ing)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteIngId === ing.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteIngredient(ing.id)}
                            className="px-2 py-1 text-[11px] font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteIngId(null)}
                            className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteIngId(ing.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#C81E1E] hover:bg-red-50 rounded border border-slate-200 transition-colors cursor-pointer"
                          aria-label={`Delete ${ing.name}`}
                        >
                          <Trash2 className="w-3 h-3" />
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Ingredients & Sales Stock Monitor
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? 'Track last updated timestamps & schedule next stock update dates per ingredient and product'
              : 'Organized by kitchen section · Live stock dates and remaining quantities synced with POS sales'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5 bg-white border border-red-200 rounded-lg px-2.5 py-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleClearAllCustom}
                  className="px-2.5 py-1 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded cursor-pointer whitespace-nowrap"
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              ingredients.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-[#C81E1E] hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Start Fresh</span>
                </button>
              )
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleRestoreDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default Stock</span>
            </button>
            <button
              type="button"
              onClick={() => openAddIngredientModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Custom Ingredient</span>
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
                ? 'Signed in as Cashier. You can view remaining stock and update dates; Admin access is required to customize or schedule stock updates.'
                : 'Sign in with your Admin Google account to customize ingredients, set next update dates, and monitor product schedules.'}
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

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Tracked Ingredients</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {metrics.totalIngredients}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Low / Out of Stock</p>
          <p className="font-mono text-2xl font-bold text-[#DC2626] tabular-nums mt-1">
            {metrics.lowOrOutCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Updates Due / Overdue</p>
          <p className="font-mono text-2xl font-bold text-[#D97706] tabular-nums mt-1">
            {metrics.dueOrOverdueCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Mapped Sales Products</p>
          <p className="font-mono text-2xl font-bold text-[#16A34A] tabular-nums mt-1">
            {metrics.mappedProductsCount}
            <span className="text-sm font-normal text-slate-400">/{menuItems.length}</span>
          </p>
        </div>
      </div>

      {/* Collapsible Priority Checklist: Needs Restock OR Scheduled Date Due */}
      {needsAttentionList.length > 0 && subTab === 'ingredients' && (
        <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowNeedsRestock((prev) => !prev)}
            aria-expanded={showNeedsRestock}
            className="w-full px-4 py-3 flex items-center justify-between text-left bg-amber-50/50 hover:bg-amber-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              {showNeedsRestock ? (
                <ChevronDown className="w-4 h-4 text-amber-700" />
              ) : (
                <ChevronRight className="w-4 h-4 text-amber-700" />
              )}
              <CalendarClock className="w-4 h-4 text-[#D97706]" />
              <span className="text-xs sm:text-sm font-bold text-slate-900">
                Needs Restock & Due Updates ({needsAttentionList.length})
              </span>
              <span className="text-xs text-slate-600 hidden sm:inline">
                · Low stock or scheduled for update today/overdue
              </span>
            </div>
            <span className="text-xs font-semibold text-amber-800">
              {showNeedsRestock ? 'Collapse' : 'Expand'}
            </span>
          </button>

          {showNeedsRestock && (
            <div className="border-t border-amber-100 divide-y divide-slate-100">
              {needsAttentionList.map((ing) => {
                const urgency = getDateUrgency(ing.nextUpdateDate, todayIso);
                return (
                  <div
                    key={ing.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{ing.name}</span>
                      <span className="text-slate-500"> · {ing.category}</span>
                      {urgency === 'overdue' && (
                        <span className="text-[#DC2626] font-semibold">
                          {' '}
                          · Update Overdue ({formatIsoDateLabel(ing.nextUpdateDate)})
                        </span>
                      )}
                      {urgency === 'today' && (
                        <span className="text-[#D97706] font-semibold">
                          {' '}
                          · Scheduled Update Today
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          ing.currentStock <= 0
                            ? 'text-[#DC2626]'
                            : ing.currentStock <= ing.lowStockThreshold
                              ? 'text-[#D97706]'
                              : 'text-slate-700'
                        }`}
                      >
                        {ing.currentStock} / {ing.lowStockThreshold} {ing.unit}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleQuickRestock(ing, 25)}
                          className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition-colors cursor-pointer font-mono tabular-nums"
                        >
                          Restock +25
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Primary Sub-Navigation & View Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit overflow-x-auto">
          {(
            [
              { id: 'ingredients', label: 'Remaining Ingredients' },
              { id: 'recipes', label: 'Sales Product Recipes' },
              { id: 'history', label: `Usage & Sales Log (${movements.length})` },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {subTab === 'history' ? (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Filter Date:
            </label>
            <input
              type="date"
              value={historyDateFilter}
              onChange={(e) => setHistoryDateFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
            {historyDateFilter && (
              <button
                type="button"
                onClick={() => setHistoryDateFilter('')}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                All Dates
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'ingredients' && (
              <>
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('grouped')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                      layoutMode === 'grouped'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>By Category</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('flat')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                      layoutMode === 'flat'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Urgent First</span>
                  </button>
                </div>

                {layoutMode === 'grouped' && groupedCategories.length > 1 && (
                  <button
                    type="button"
                    onClick={toggleAllCategories}
                    className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {allCollapsed ? 'Expand All' : 'Collapse All'}
                  </button>
                )}

                <select
                  value={healthFilter}
                  onChange={(e) => setHealthFilter(e.target.value as StockHealthFilter)}
                  className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                >
                  <option value="all">All Statuses</option>
                  <option value="alerts">Low & Out of Stock</option>
                  <option value="due">Update Due / Overdue</option>
                  <option value="healthy">In Stock Only</option>
                </select>
              </>
            )}

            <div className="relative flex-1 sm:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  subTab === 'ingredients'
                    ? 'Search item, date, notes...'
                    : 'Search menu product...'
                }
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
          </div>
        )}
      </div>

      {/* Batch Action Bar when ingredients are selected */}
      {isAdmin && subTab === 'ingredients' && selectedIngIds.length > 0 && (
        <div className="bg-white border border-slate-300 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-slate-900">
              {selectedIngIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIngIds([])}
              className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Batch Schedule Next Update Date */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={batchNextDate}
                onChange={(e) => setBatchNextDate(e.target.value)}
                className="px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
              <button
                type="button"
                disabled={saving || !batchNextDate}
                onClick={handleBatchSetNextDate}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Set Update Date
              </button>
            </div>

            {/* Batch Move Category */}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                list="batch-cat-suggestions"
                value={batchMoveCategory}
                onChange={(e) => setBatchMoveCategory(e.target.value)}
                placeholder="Move to category..."
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-40 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
              />
              <datalist id="batch-cat-suggestions">
                {categorySuggestions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <button
                type="button"
                disabled={saving || !batchMoveCategory.trim()}
                onClick={handleBatchMoveCategory}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Move
              </button>
            </div>

            {confirmBatchDelete ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleBatchDeleteIngredients}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Confirm Delete ({selectedIngIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBatchDelete(false)}
                  className="px-2 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBatchDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Dynamic Category Quick-Filter Bar for Ingredients */}
      {subTab === 'ingredients' && availableCategories.length > 0 && (
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(['All', ...availableCategories] as const).map((cat) => {
            const active = categoryFilter === cat;
            const count =
              cat === 'All'
                ? ingredients.length
                : ingredients.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Category Quick-Filter Bar for Product Recipes */}
      {subTab === 'recipes' && (
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(['All', ...availableMenuCategories] as const).map((cat) => {
            const active = recipeCategoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setRecipeCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: Remaining Ingredients */}
      {subTab === 'ingredients' && (
        ingredients.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-bold text-slate-900">Your custom ingredient list is empty</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add your own store ingredients with custom categories, units, and update dates—or restore the Pepper Spot starter list anytime.
            </p>
            {isAdmin && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openAddIngredientModal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Custom Ingredient</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestoreDefaults}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Load Starter Ingredients</span>
                </button>
              </div>
            )}
          </div>
        ) : filteredIngredients.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">No ingredients match</p>
            <p className="text-xs text-slate-500">
              Clear the search, category, or status filter to view all kitchen stock.
            </p>
          </div>
        ) : layoutMode === 'flat' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {renderIngredientTable(flatSortedIngredients, false)}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedCategories.map(({ category, items, lowCount, outCount, dueCount }) => {
              const isCollapsed = Boolean(collapsedCategories[category]);
              const isRenaming = renamingCategory === category;

              return (
                <div
                  key={category}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
                    {isRenaming ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={renameCatDraft}
                          onChange={(e) => setRenameCatDraft(e.target.value)}
                          maxLength={60}
                          autoFocus
                          className="px-2.5 py-1 text-sm font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                        />
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleRenameCategorySubmit(category)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-white bg-[#C81E1E] rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingCategory(null)}
                          className="px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        aria-expanded={!isCollapsed}
                        className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span className="text-sm font-bold text-slate-900">{category}</span>
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          · {items.length} {items.length === 1 ? 'item' : 'items'}
                        </span>
                        {outCount > 0 && (
                          <span className="text-xs font-semibold text-[#DC2626]">
                            · {outCount} out
                          </span>
                        )}
                        {lowCount > 0 && (
                          <span className="text-xs font-semibold text-[#D97706]">
                            · {lowCount} low
                          </span>
                        )}
                        {dueCount > 0 && (
                          <span className="text-xs font-semibold text-[#D97706]">
                            · {dueCount} due update
                          </span>
                        )}
                      </button>
                    )}

                    <div className="flex items-center gap-2 shrink-0">
                      {isAdmin && !isRenaming && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingCategory(category);
                              setRenameCatDraft(category);
                            }}
                            title={`Rename ${category}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 bg-white hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAddIngredientModal(category)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-[#C81E1E]" />
                            <span>Add</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {isCollapsed ? 'Expand' : 'Collapse'}
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="border-t border-slate-200">
                      {renderIngredientTable(items, true)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: Sales Product Recipes (Grouped by Menu Category + Product Update Monitor) */}
      {subTab === 'recipes' && (
        groupedRecipeSections.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">No menu products match</p>
            <p className="text-xs text-slate-500">
              Clear the search or select All categories to inspect product recipes.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedRecipeSections.map(({ category, rows }) => (
              <div
                key={category}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    {category}{' '}
                    <span className="text-xs font-normal text-slate-500 font-mono tabular-nums">
                      ({rows.length})
                    </span>
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="py-2.5 px-4">Sales Product</th>
                        <th className="py-2.5 px-4">Ingredients Deducted Per 1 Sold</th>
                        <th className="py-2.5 px-4">Product Update Monitor</th>
                        <th className="py-2.5 px-4 text-right">Can Still Make</th>
                        {isAdmin && <th className="py-2.5 px-4 text-right">Recipe</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {rows.map(
                        ({
                          item,
                          recipe,
                          availability,
                          earliestNextDate,
                          earliestNextIng,
                          latestIngUpdateMs,
                        }) => {
                          const mappedList = (recipe?.ingredients || [])
                            .map((ri) => {
                              const ing = ingLookup.get(ri.ingredientId);
                              return ing ? { ...ri, ing } : null;
                            })
                            .filter(Boolean) as {
                            ingredientId: string;
                            qty: number;
                            ing: Ingredient;
                          }[];

                          const isZeroPortions = availability.maxPortions === 0;
                          const isLowPortions =
                            availability.maxPortions !== null &&
                            availability.maxPortions > 0 &&
                            availability.maxPortions <= 5;
                          const nextUrgency = getDateUrgency(earliestNextDate, todayIso);

                          return (
                            <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-4 align-top">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-9 rounded-md object-cover border border-slate-200 shrink-0"
                                  />
                                  <div>
                                    <p className="font-bold text-slate-900">{item.name}</p>
                                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                                      ₱{item.price.toLocaleString('en-PH')}
                                      {item.hasDrinkChoice
                                        ? ' · Drink choice swaps flavor mix'
                                        : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-4 align-top">
                                {mappedList.length === 0 ? (
                                  <span className="text-slate-400 italic">
                                    No ingredients linked yet
                                  </span>
                                ) : (
                                  <p className="text-slate-700 leading-relaxed">
                                    {mappedList
                                      .map(
                                        (m) =>
                                          `${m.qty}× ${m.ing.name} (${m.ing.currentStock} left)`
                                      )
                                      .join(' · ')}
                                  </p>
                                )}
                              </td>

                              <td className="py-3 px-4 align-top whitespace-nowrap">
                                {earliestNextDate ? (
                                  <div>
                                    <p
                                      className={`font-mono font-semibold text-[11px] tabular-nums ${
                                        nextUrgency === 'overdue'
                                          ? 'text-[#DC2626]'
                                          : nextUrgency === 'today'
                                            ? 'text-[#D97706]'
                                            : 'text-slate-800'
                                      }`}
                                    >
                                      {nextUrgency === 'overdue'
                                        ? `Overdue (${formatIsoDateLabel(earliestNextDate)})`
                                        : nextUrgency === 'today'
                                          ? 'Update Today'
                                          : `Next: ${formatIsoDateLabel(earliestNextDate)}`}
                                    </p>
                                    {earliestNextIng && (
                                      <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                        {earliestNextIng.name}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-slate-400">
                                    No update date scheduled
                                  </p>
                                )}
                                {latestIngUpdateMs > 0 && (
                                  <p className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                                    Last stock sync: {formatDateTimeShort(latestIngUpdateMs)}
                                  </p>
                                )}
                              </td>

                              <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                                {availability.maxPortions === null ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <div>
                                    <p
                                      className={`font-mono font-bold tabular-nums ${
                                        isZeroPortions
                                          ? 'text-[#DC2626]'
                                          : isLowPortions
                                            ? 'text-[#D97706]'
                                            : 'text-[#16A34A]'
                                      }`}
                                    >
                                      {availability.maxPortions} portions
                                    </p>
                                    {availability.limitingIngredient && (
                                      <p className="text-[11px] text-slate-500">
                                        Limit: {availability.limitingIngredient.name}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </td>

                              {isAdmin && (
                                <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => openRecipeModal(item, recipe)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                                  >
                                    <Utensils className="w-3 h-3 text-[#C81E1E]" />
                                    <span>Edit Recipe</span>
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 3: Usage & Sales Log (With Full Date + Time) */}
      {subTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredMovements.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                {historyDateFilter
                  ? `No ingredient updates on ${formatIsoDateLabel(historyDateFilter)}`
                  : 'No ingredient movements yet'}
              </p>
              <p className="text-xs text-slate-500">
                Every POS sale placed on the Register and every Admin restock or stock count will appear here with its date and time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Event</th>
                    <th className="py-3 px-4">Reference & Summary</th>
                    <th className="py-3 px-4">Ingredient Deltas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="font-mono font-semibold text-slate-900 tabular-nums">
                          {new Date(mov.createdAtMs).toLocaleDateString('en-PH', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}{' '}
                          ·{' '}
                          {new Date(mov.createdAtMs).toLocaleTimeString('en-PH', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-500">{mov.actorName}</p>
                      </td>

                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        {mov.type === 'sale' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#C81E1E]">
                            <ArrowDownRight className="w-3.5 h-3.5" />
                            <span>POS Sale</span>
                          </span>
                        )}
                        {mov.type === 'restock' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>Restock</span>
                          </span>
                        )}
                        {mov.type === 'cancel_restore' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Order Cancelled</span>
                          </span>
                        )}
                        {mov.type === 'adjustment' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#D97706]">
                            <PackagePlus className="w-3.5 h-3.5" />
                            <span>Adjustment</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top">
                        <p className="font-mono font-bold text-slate-900">{mov.reference}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">{mov.summary}</p>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <p className="font-mono text-[11px] text-slate-700 leading-relaxed tabular-nums">
                          {mov.deltas
                            .map(
                              (d) =>
                                `${d.delta > 0 ? `+${d.delta}` : d.delta} ${d.unit} ${d.ingredientName}`
                            )
                            .join(' · ')}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add / Customize Ingredient Modal */}
      {isAdmin && showIngredientModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingIngredient ? 'Customize Ingredient' : 'Add Custom Ingredient'}
                </h3>
                <p className="text-xs text-slate-500">
                  Set custom category, unit, next stock update date, and product links
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIngredientModal(false)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
                aria-label="Close ingredient modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveIngredient} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ingredient Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={ingName}
                    onChange={(e) => setIngName(e.target.value)}
                    placeholder="e.g., Crispy Burger Patty"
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
                    list="ing-category-suggestions"
                    value={ingCategory}
                    onChange={(e) => setIngCategory(e.target.value)}
                    placeholder="e.g., Packaging, Spices..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                  <datalist id="ing-category-suggestions">
                    {categorySuggestions.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit (Custom)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    list="ing-unit-suggestions"
                    value={ingUnit}
                    onChange={(e) => setIngUnit(e.target.value)}
                    placeholder="pcs, packs, g..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                  <datalist id="ing-unit-suggestions">
                    {UNIT_PRESETS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Remaining Stock
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.5"
                    value={ingStock}
                    onChange={(e) => setIngStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Low Alert At
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={ingThreshold}
                    onChange={(e) => setIngThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>
              </div>

              {/* Next Stock Update / Restock Date */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-900">
                      When to Update / Restock Next
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Set a reminder date so you can monitor when this stock & linked products need updating
                    </p>
                  </div>
                  <input
                    type="date"
                    value={ingNextUpdateDate}
                    onChange={(e) => setIngNextUpdateDate(e.target.value)}
                    className="px-3 py-1.5 text-xs font-mono font-semibold border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIngNextUpdateDate(addDaysIso(0))}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setIngNextUpdateDate(addDaysIso(1))}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => setIngNextUpdateDate(addDaysIso(3))}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    +3 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setIngNextUpdateDate(addDaysIso(7))}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    +7 Days
                  </button>
                  {ingNextUpdateDate && (
                    <button
                      type="button"
                      onClick={() => setIngNextUpdateDate('')}
                      className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear Date
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custom Notes / Pack Size (Optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={ingNotes}
                  onChange={(e) => setIngNotes(e.target.value)}
                  placeholder="e.g., 1 pack = 20 pcs · Freezer 1 · Supplier name"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                />
              </div>

              {/* Direct Product Sales Deduction Mapping */}
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Link to Sales Products ({Object.keys(ingLinkedProducts).length} linked)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Check any menu product that deducts this ingredient per 1 sold
                    </p>
                  </div>
                  <input
                    type="text"
                    value={ingModalProductSearch}
                    onChange={(e) => setIngModalProductSearch(e.target.value)}
                    placeholder="Filter menu items..."
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white sm:w-44 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                  />
                </div>

                <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {modalFilteredMenuItems.map((m) => {
                    const linkedQty = ingLinkedProducts[m.id];
                    const isChecked = typeof linkedQty === 'number' && linkedQty > 0;
                    return (
                      <div
                        key={m.id}
                        className={`px-3 py-2 flex items-center justify-between gap-3 text-xs ${
                          isChecked ? 'bg-red-50/40' : 'hover:bg-slate-50'
                        }`}
                      >
                        <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              setIngLinkedProducts((prev) => {
                                const next = { ...prev };
                                if (e.target.checked) {
                                  next[m.id] = 1;
                                } else {
                                  delete next[m.id];
                                }
                                return next;
                              });
                            }}
                            className="rounded border-slate-300 text-[#C81E1E] focus:ring-[#C81E1E]"
                          />
                          <span className="font-semibold text-slate-900 truncate">{m.name}</span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            · {m.category}
                          </span>
                        </label>

                        {isChecked && (
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <span className="text-[11px] text-slate-500">Deduct:</span>
                            <input
                              type="number"
                              min="0.1"
                              step="0.5"
                              value={linkedQty}
                              onChange={(e) => {
                                const val = Math.max(0.1, Number.parseFloat(e.target.value) || 0.1);
                                setIngLinkedProducts((prev) => ({ ...prev, [m.id]: val }));
                              }}
                              className="w-14 px-1.5 py-1 text-right font-mono font-bold text-xs border border-slate-200 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                            />
                            <span className="text-[11px] text-slate-500">
                              {ingUnit || 'pcs'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                {editingIngredient ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      await handleDeleteIngredient(editingIngredient.id);
                      setShowIngredientModal(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C81E1E] hover:bg-red-50 rounded-lg border border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowIngredientModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Ingredient'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Recipe Modal */}
      {isAdmin && editingRecipeItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Recipe: {editingRecipeItem.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Ingredients deducted automatically each time 1 unit is sold
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecipeItem(null)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
                aria-label="Close recipe modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRecipe} className="p-5 overflow-y-auto space-y-3">
              {draftRecipeRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No ingredients mapped yet. Click Add Ingredient Row below.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {draftRecipeRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={row.ingredientId}
                        onChange={(e) =>
                          setDraftRecipeRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, ingredientId: e.target.value } : r
                            )
                          )
                        }
                        className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                      >
                        {orderedIngredients.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.category} — {ing.name} ({ing.unit})
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min="0.1"
                        step="0.5"
                        value={row.qty}
                        onChange={(e) =>
                          setDraftRecipeRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, qty: Math.max(0.1, Number.parseFloat(e.target.value) || 0) }
                                : r
                            )
                          )
                        }
                        className="w-20 px-2.5 py-2 text-xs text-right font-mono font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setDraftRecipeRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 text-slate-400 hover:text-[#C81E1E] cursor-pointer"
                        aria-label="Remove ingredient row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {ingredients.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDraftRecipeRows((prev) => [
                      ...prev,
                      { ingredientId: orderedIngredients[0].id, qty: 1 },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Ingredient Row</span>
                </button>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingRecipeItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Recipe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
