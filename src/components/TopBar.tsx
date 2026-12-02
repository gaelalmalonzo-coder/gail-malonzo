import { LogIn, LogOut } from 'lucide-react';

export type NavTab = 'register' | 'orders' | 'stock' | 'menu' | 'team';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  userDisplayName: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

export function TopBar({
  activeTab,
  onSelectTab,
  userDisplayName,
  onSignIn,
  onSignOut,
  authLoading,
}: TopBarProps) {
  const navItems: { id: NavTab; label: string }[] = [
    { id: 'register', label: 'Register' },
    { id: 'orders', label: 'Orders' },
    { id: 'stock', label: 'Stock' },
    { id: 'menu', label: 'Menu' },
    { id: 'team', label: 'Team' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('register')}
          className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] rounded"
        >
          Pepper Spot
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`text-sm font-semibold whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] ${
                  isActive
                    ? 'text-[#C81E1E] border-[#C81E1E]'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          {userDisplayName ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authLoading}
              title={`Signed in as ${userDisplayName} — Click to sign out`}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
            >
              <span className="max-w-[120px] truncate">{userDisplayName}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-600" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#C81E1E] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
            >
              <LogIn className="w-4 h-4" />
              <span>{authLoading ? 'Signing in...' : 'Team Sign In'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
