import { useEffect, useState } from 'react';
import { Trash2, UserPlus, Users } from 'lucide-react';
import type { StoreInvite, StoreMember, StoreProfile } from '../types/pos';

interface TeamViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  store: StoreProfile | null;
  role: 'admin' | 'cashier';
  currentUid: string | null;
  members: StoreMember[];
  invites: StoreInvite[];
  onInviteEmail: (email: string) => Promise<void>;
  onRemoveInvite: (inviteId: string) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onUpdateStore: (name: string, branch: string) => Promise<void>;
}

export function TeamView({
  isSignedIn,
  onSignIn,
  store,
  role,
  currentUid,
  members,
  invites,
  onInviteEmail,
  onRemoveInvite,
  onRemoveMember,
  onUpdateStore,
}: TeamViewProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [storeName, setStoreName] = useState(store?.name || 'Pepper Spot');
  const [storeBranch, setStoreBranch] = useState(store?.branch || 'Bagong Silangan');
  const [savingStore, setSavingStore] = useState(false);
  const [confirmRemoveMemberUid, setConfirmRemoveMemberUid] = useState<string | null>(null);

  useEffect(() => {
    if (store) {
      setStoreName(store.name);
      setStoreBranch(store.branch);
    }
  }, [store]);

  if (!isSignedIn || !store) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-red-50 text-[#C81E1E] flex items-center justify-center mx-auto">
          <Users className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">Sync Your Store Team Online</h1>
          <p className="text-sm text-slate-600">
            Sign in with Google to sync Pepper Spot orders, receipts, and menu updates across
            every cashier device in real time.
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
    );
  }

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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Store & Team Management
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Store ID: <span className="font-mono">{store.id}</span> · Your Role:{' '}
          <span className="font-semibold capitalize">{role}</span>
        </p>
      </div>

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
