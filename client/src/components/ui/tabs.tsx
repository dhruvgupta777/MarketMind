import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface TabsBarProps<T extends string> {
  tabs: TabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  rightSlot?: ReactNode;
  className?: string;
}

export function TabsBar<T extends string>({
  tabs,
  activeTab,
  onChange,
  rightSlot,
  className,
}: TabsBarProps<T>) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-0',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1" role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={cn(
                'relative -mb-px inline-flex items-center gap-1.5 whitespace-nowrap rounded-t-lg border-b-2 border-transparent px-3 py-2.5 text-[13px] font-medium transition-colors',
                isActive
                  ? 'border-primary text-primary'
                  : 'text-muted-foreground hover:border-border hover:text-foreground',
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums',
                    isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot}
    </div>
  );
}
