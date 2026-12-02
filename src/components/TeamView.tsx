import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  HardDriveDownload,
  Lock,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  Ingredient,
  MenuItem,
  ProductRecipe,
  StockMovement,
  StoreBackupPayload,
  StoreBackupRecord,
  StoreInvite,
  StoreMember,
  StoreProfile,
} from '../types/pos';

interface TeamViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  store: StoreProfile | null;
  role: 'admin' | 'cashier';
  currentUid: string | null;
  members: StoreMember[];
  invites: StoreInvite[];
  menuItems: MenuItem[];
  ingredients: Ingredient[];
  recipes: ProductRecipe[];
  stockMovements: StockMovement[];
  backups: StoreBackupRecord[];
  backupsLoading: boolean;
  onInviteEmail: (email: string) => Promise<void>;
  onRemoveInvite: (inviteId: string) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onUpdateStore: (name: string, branch: string) => Promise<void>;
  onCreateCloudBackup: (label: string) => Promise<void>;
  onDeleteCloudBackup: (backupId: string) => Promise<void>;
  onRestoreBackup: (payload: StoreBackupPayload) => Promise<void>;
}

function downloadBackupJson(payload: StoreBackupPayload, filenamePrefix = 'pepper-spot-backup') {
  const datePart = new Date(payload.exportedAtMs || Date.now()).toISOString().slice(0, 10);
  const safePrefix = filenamePrefix
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = `${safePrefix || 'pepper-spot-backup'}-${datePart}.json`;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatBackupTimestamp(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseUploadedBackupJson(rawText: string): StoreBackupPayload {
  const parsed = JSON.parse(rawText) as Partial<StoreBackupPayload>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  if (
    !Array.isArray(parsed.menuItems) ||
    !Array.isArray(parsed.ingredients) ||
    !Array.isArray(parsed.recipes)
  ) {
    throw new Error(
      'This file is missing menu, ingredients, or recipes data. Please select a valid Pepper Spot backup (.json).'
    );
  }
  return {
    version: typeof parsed.version === 'number' ? parsed.version : 1,
    exportedAtMs:
      typeof parsed.exportedAtMs === 'number' ? parsed.exportedAtMs : Date.now(),
    storeName:
      typeof parsed.storeName === 'string' && parsed.storeName.trim()
        ? parsed.storeName.trim()
        : 'Pepper Spot',
    storeBranch:
      typeof parsed.storeBranch === 'string' && parsed.storeBranch.trim()
        ? parsed.storeBranch.trim()
        : 'Bagong Silangan',
    menuItems: parsed.menuItems,
    ingredients: parsed.ingredients,
    recipes: parsed.recipes,
    stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
  };
}

export function TeamView({
  isSignedIn,
  onSignIn,
  store,
  role,
  currentUid,
  members,
  invites,
  menuItems,
  ingredients,
  recipes,
  stockMovements,
  backups,
  backupsLoading,
  onInviteEmail,
  onRemoveInvite,
  onRemoveMember,
  onUpdateStore,
  onCreateCloudBackup,
  onDeleteCloudBackup,
  onRestoreBackup,
}: TeamViewProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [storeName, setStoreName] = useState(store?.name || 'Pepper Spot');
  const [storeBranch, setStoreBranch] = useState(store?.branch || 'Bagong Silangan');
  const [savingStore, setSavingStore] = useState(false);
  const [confirmRemoveMemberUid, setConfirmRemoveMemberUid] = useState<string | null>(null);

  // Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cloudLabel, setCloudLabel] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupSuccess, setBackupSuccess] = useState<string | null>(null);
  const [pendingJsonRestore, setPendingJsonRestore] = useState<{
    fileName: string;
    payload: StoreBackupPayload;
  } | null>(null);
  const [confirmRestoreCloudId, setConfirmRestoreCloudId] = useState<string | null>(null);
  const [confirmDeleteCloudId, setConfirmDeleteCloudId] = useState<string | null>(null);

  useEffect(() => {
    if (store) {
      setStoreName(store.name);
      setStoreBranch(store.branch);
    }
  }, [store]);

  const canManageBackup = !isSignedIn || role === 'admin';

  const buildCurrentPayload = (): StoreBackupPayload => ({
    version: 1,
    exportedAtMs: Date.now(),
    storeName: store?.name || storeName || 'Pepper Spot',
    storeBranch: store?.branch || storeBranch || 'Bagong Silangan',
    menuItems,
    ingredients,
    recipes,
    stockMovements,
  });

  const handleDownloadCurrentBackup = () => {
    setBackupError(null);
    const payload = buildCurrentPayload();
    downloadBackupJson(payload);
    setBackupSuccess(
      `Downloaded setup backup (${payload.menuItems.length} products, ${payload.ingredients.length} ingredients, ${payload.recipes.length} recipes).`
    );
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    setBackupSuccess(null);
    try {
      const text = await file.text();
      const parsed = parseUploadedBackupJson(text);
      setPendingJsonRestore({ fileName: file.name, payload: parsed });
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Unable to read backup file.');
      setPendingJsonRestore(null);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmJsonRestore = async () => {
    if (!pendingJsonRestore || !canManageBackup) return;
    setBackupBusy(true);
    setBackupError(null);
    setBackupSuccess(null);
    try {
      await onRestoreBackup(pendingJsonRestore.payload);
      setBackupSuccess(
        `Restored setup from "${pendingJsonRestore.fileName}" (${pendingJsonRestore.payload.menuItems.length} products, ${pendingJsonRestore.payload.ingredients.length} ingredients).`
      );
      setPendingJsonRestore(null);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to restore setup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleCreateCloudSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || role !== 'admin') return;
    setBackupBusy(true);
    setBackupError(null);
    setBackupSuccess(null);
    try {
      await onCreateCloudBackup(cloudLabel);
      setCloudLabel('');
      setBackupSuccess('Cloud setup backup saved to Firebase.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to save cloud backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmCloudRestore = async (record: StoreBackupRecord) => {
    if (!isSignedIn || role !== 'admin') return;
    setBackupBusy(true);
    setBackupError(null);
    setBackupSuccess(null);
    try {
      await onRestoreBackup(record.payload);
      setConfirmRestoreCloudId(null);
      setBackupSuccess(`Restored cloud backup "${record.label}".`);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to restore cloud backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmCloudDelete = async (backupId: string) => {
    if (!isSignedIn || role !== 'admin') return;
    setBackupBusy(true);
    setBackupError(null);
    setBackupSuccess(null);
    try {
      await onDeleteCloudBackup(backupId);
      setConfirmDeleteCloudId(null);
      setBackupSuccess('Cloud backup deleted.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to delete cloud backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inviteEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setInviteError('Please enter a valid Google email address.');
      return;
    }
    setInviteError('');
    setInviting(true);
    try {
      await onInviteEmail(clean);
      setInviteEmail('');
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to send invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    try {
      await onUpdateStore(storeName, storeBranch);
    } finally {
      setSavingStore(false);
    }
  };

  const renderBackupCard = () => (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-50 text-[#C81E1E] flex items-center justify-center shrink-0">
            <HardDriveDownload className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Setup Backup &amp; Restore</h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Current setup: {menuItems.length} products · {ingredients.length} ingredients ·{' '}
              {recipes.length} recipes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleBackupFileSelected}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleDownloadCurrentBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Setup Backup (.json)</span>
          </button>

          {canManageBackup && (
            <button
              type="button"
              disabled={backupBusy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#C81E1E]" />
              <span>Restore from File (.json)</span>
            </button>
          )}
        </div>
      </div>

      {!canManageBackup && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-600">
          <Lock className="w-3.5 h-3.5 text-[#C81E1E] shrink-0" />
          <span>
            Cashiers can download a copy of the setup, but only the store Admin can restore or
            manage cloud backups.
          </span>
        </div>
      )}

      {backupError && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-red-900">
          <span>{backupError}</span>
          <button
            type="button"
            onClick={() => setBackupError(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {backupSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            {backupSuccess}
          </span>
          <button
            type="button"
            onClick={() => setBackupSuccess(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Pending File Restore Preview & Confirm */}
      {pendingJsonRestore && canManageBackup && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-amber-950">
                Ready to restore from &ldquo;{pendingJsonRestore.fileName}&rdquo;
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5 font-mono tabular-nums">
                {pendingJsonRestore.payload.storeName} ({pendingJsonRestore.payload.storeBranch}) ·{' '}
                {pendingJsonRestore.payload.menuItems.length} products ·{' '}
                {pendingJsonRestore.payload.ingredients.length} ingredients ·{' '}
                {pendingJsonRestore.payload.recipes.length} recipes · Exported{' '}
                {formatBackupTimestamp(pendingJsonRestore.payload.exportedAtMs)}
              </p>
              <p className="text-[11px] text-amber-900 mt-1">
                Restoring replaces your current menu catalog, ingredients, recipes, and stock log
                {isSignedIn ? ' across all connected devices.' : ' in this session.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingJsonRestore(null)}
              className="p-1 text-amber-700 hover:text-amber-950 cursor-pointer"
              aria-label="Cancel file restore"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={backupBusy}
              onClick={handleConfirmJsonRestore}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{backupBusy ? 'Restoring...' : 'Confirm Restore Setup'}</span>
            </button>
            <button
              type="button"
              disabled={backupBusy}
              onClick={() => setPendingJsonRestore(null)}
              className="px-3 py-1.5 text-xs font-semibold text-amber-900 hover:text-amber-950 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Cloud Backups Section (Admin Signed In) */}
      {isSignedIn && store && role === 'admin' && (
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#C81E1E]" />
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Cloud Backups (Firebase)
            </h3>
          </div>

          <form onSubmit={handleCreateCloudSnapshot} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={100}
              value={cloudLabel}
              onChange={(e) => setCloudLabel(e.target.value)}
              placeholder="Backup label (e.g., Before New Menu Update)"
              className="flex-1 px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
            <button
              type="submit"
              disabled={backupBusy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{backupBusy ? 'Saving...' : 'Save Cloud Backup'}</span>
            </button>
          </form>

          {backupsLoading ? (
            <p className="text-xs text-slate-500">Loading saved cloud backups...</p>
          ) : backups.length === 0 ? (
            <p className="text-xs text-slate-500">
              No cloud snapshots yet. Save a cloud backup before major menu or stock changes so you
              can roll back anytime.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {backups.map((bkp) => (
                <div
                  key={bkp.id}
                  className="p-3 bg-white hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{bkp.label}</p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {formatBackupTimestamp(bkp.createdAtMs)} · {bkp.menuCount} products ·{' '}
                      {bkp.ingredientCount} ingredients · {bkp.recipeCount} recipes · by{' '}
                      {bkp.createdByName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        downloadBackupJson(bkp.payload, bkp.label);
                        setBackupSuccess(`Downloaded "${bkp.label}" as JSON file.`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>.json</span>
                    </button>

                    {confirmRestoreCloudId === bkp.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={backupBusy}
                          onClick={() => handleConfirmCloudRestore(bkp)}
                          className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded cursor-pointer"
                        >
                          Confirm Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreCloudId(null)}
                          className="px-2 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={backupBusy}
                        onClick={() => {
                          setConfirmDeleteCloudId(null);
                          setConfirmRestoreCloudId(bkp.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-[#C81E1E]" />
                        <span>Restore</span>
                      </button>
                    )}

                    {confirmDeleteCloudId === bkp.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={backupBusy}
                          onClick={() => handleConfirmCloudDelete(bkp.id)}
                          className="px-2.5 py-1 text-[11px] font-bold text-white bg-slate-900 rounded cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCloudId(null)}
                          className="px-2 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={backupBusy}
                        onClick={() => {
                          setConfirmRestoreCloudId(null);
                          setConfirmDeleteCloudId(bkp.id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-[#C81E1E] border border-slate-200 rounded cursor-pointer"
                        aria-label={`Delete backup ${bkp.label}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (!isSignedIn || !store) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        {renderBackupCard()}

        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-[#C81E1E] flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900">Sync Your Store Team Online</h1>
            <p className="text-sm text-slate-600">
              Sign in with Google to save cloud backups in Firebase and sync Pepper Spot orders,
              receipts, stock, and menu updates across every cashier device.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Store, Backup &amp; Team Management
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Store ID: <span className="font-mono">{store.id}</span> · Your Role:{' '}
          <span className="font-semibold capitalize">{role}</span>
        </p>
      </div>

      {/* Setup Backup & Restore */}
      {renderBackupCard()}

      {/* Store Branch Info */}
      <form
        onSubmit={handleSaveStore}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Receipt Header Details</h2>
          {role === 'admin' && (
            <button
              type="submit"
              disabled={savingStore}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              {savingStore ? 'Saving...' : 'Save Store Info'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Store Name</label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              disabled={role !== 'admin'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Name</label>
            <input
              type="text"
              value={storeBranch}
              onChange={(e) => setStoreBranch(e.target.value)}
              disabled={role !== 'admin'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
          </div>
        </div>
      </form>

      {/* Invite Team Cashiers */}
      {role === 'admin' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Invite Cashier to Your Team</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Add a teammate&apos;s Google email below. When they open the POS and click Team Sign
              In, they automatically connect to {store.name} ({store.branch}).
            </p>
          </div>

          <form onSubmit={handleInviteSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="cashier.teammate@gmail.com"
              className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C81E1E]"
            />
            <button
              type="submit"
              disabled={inviting}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{inviting ? 'Adding...' : 'Invite Cashier'}</span>
            </button>
          </form>

          {inviteError && <p className="text-xs font-medium text-[#C81E1E]">{inviteError}</p>}

          {invites.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <p className="text-xs font-semibold text-slate-500">Invited Cashier Emails</p>
              <div className="divide-y divide-slate-100">
                {invites.map((inv) => (
                  <div key={inv.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium text-slate-900">{inv.email}</span>
                      <span className="text-slate-400"> · Cashier Invite</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveInvite(inv.id)}
                      className="p-1 text-slate-400 hover:text-[#C81E1E] cursor-pointer"
                      aria-label={`Remove invite for ${inv.email}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Members List */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Active Team Members</h2>
        {members.length === 0 ? (
          <p className="text-xs text-slate-500">No active members loaded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((member) => (
              <div key={member.uid} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900">{member.displayName}</p>
                  <p className="text-[11px] text-slate-500 capitalize">
                    {member.role} · {member.active ? 'Active' : 'Inactive'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    {member.uid.slice(0, 8)}…
                  </span>
                  {role === 'admin' &&
                    member.uid !== currentUid &&
                    (confirmRemoveMemberUid === member.uid ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onRemoveMember(member.uid);
                            setConfirmRemoveMemberUid(null);
                          }}
                          className="px-2 py-1 text-[11px] font-bold text-white bg-[#C81E1E] rounded cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveMemberUid(null)}
                          className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveMemberUid(member.uid)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#C81E1E] border border-slate-200 rounded cursor-pointer"
                        aria-label={`Delete member ${member.displayName}`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
