import React, { useEffect, useId, useRef } from 'react';
import {
  useDesktopSubNav,
  useDesktopSubNavActions,
} from '../context/DesktopSubNavContext';

export interface SubPageItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  accent?: 'green' | 'amber' | 'red' | 'neutral';
}

interface SubPageBarProps<T extends string> {
  items: SubPageItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}

export function SubPageBar<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel = 'Workspace sections',
}: SubPageBarProps<T>) {
  const navState = useDesktopSubNav();
  const actions = useDesktopSubNavActions();
  const ownerId = useId();
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const signature = `${activeId}|${items
    .map((item) => `${item.id}:${item.label}:${item.count ?? ''}:${item.accent ?? ''}`)
    .join('|')}`;
  const itemIdsKey = items.map((item) => item.id).join('|');

  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    const pendingId = navState?.pendingJump?.id;
    if (!pendingId || !actions) return;
    if (itemsRef.current.some((item) => item.id === pendingId)) {
      onChangeRef.current(pendingId as T);
      actions.clearPendingSubNavJump();
    }
  }, [navState?.pendingJump, itemIdsKey, actions]);

  useEffect(() => {
    if (!actions) return;
    actions.registerSubNav({
      ownerId,
      signature,
      ariaLabel,
      activeId,
      items: itemsRef.current as SubPageItem<string>[],
      onChange: (id: string) => onChangeRef.current(id as T),
    });
  }, [actions, ownerId, signature, ariaLabel, activeId]);

  useEffect(() => {
    if (!actions) return;
    return () => {
      actions.clearSubNav(ownerId);
    };
  }, [actions, ownerId]);

  return (
    <nav
      aria-label={ariaLabel}
      className="md:hidden flex items-center gap-1 overflow-x-auto pb-0.5 border-b border-[#EAE6DD]"
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        const countTone =
          item.accent === 'red'
            ? 'text-[#B91C1C]'
            : item.accent === 'amber'
              ? 'text-[#B45309]'
              : 'text-[#139A78]';

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-[40px] px-3.5 py-2 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 -mb-[1px] ${
              isActive
                ? 'border-[#EA6C53] text-[#154334]'
                : 'border-transparent text-[#6B7280] hover:text-[#154334]'
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={`font-mono text-[11px] font-bold tabular-nums ${
                  isActive ? 'text-[#EA6C53]' : countTone
                }`}
              >
                ({item.count})
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
