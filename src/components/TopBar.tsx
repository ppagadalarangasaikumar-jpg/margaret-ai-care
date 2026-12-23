export type AppView = 'practice' | 'feedback' | 'design-note';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onNewSession: () => void;
  isCreatingSession: boolean;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'practice', label: 'Practice' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'design-note', label: 'Design Note' },
];

export function TopBar({
  activeView,
  onSelectView,
  onNewSession,
  isCreatingSession,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 bg-[#F7F8F7]/95 backdrop-blur-sm border-b border-[#DCE2E0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onSelectView('practice')}
          className="font-display text-2xl font-medium tracking-tight text-[#1C2422] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#1E5C54] transition-colors"
        >
          Margaret
        </button>

        <nav
          aria-label="Primary"
          className="flex items-center gap-4 sm:gap-7 text-sm font-medium overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#1E5C54]'
                    : 'text-[#52605C] hover:text-[#1C2422]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#1E5C54] transition-opacity duration-150 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewSession}
            disabled={isCreatingSession}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E5C54] hover:bg-[#164741] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isCreatingSession ? 'Starting…' : 'New Session'}
          </button>
        </div>
      </div>
    </header>
  );
}
