import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { SubPageItem } from '../components/SubPageBar';

export interface DesktopSubNavState {
  ownerId: string;
  signature: string;
  ariaLabel?: string;
  activeId: string;
  items: SubPageItem<string>[];
  onChange: (id: string) => void;
}

interface DesktopSubNavStateValue {
  subNav: DesktopSubNavState | null;
}

interface DesktopSubNavActionsValue {
  registerSubNav: (next: DesktopSubNavState) => void;
  clearSubNav: (ownerId: string) => void;
}

const DesktopSubNavStateContext = createContext<DesktopSubNavStateValue | null>(null);
const DesktopSubNavActionsContext = createContext<DesktopSubNavActionsValue | null>(
  null,
);

export const DesktopSubNavProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [subNav, setSubNav] = useState<DesktopSubNavState | null>(null);

  const registerSubNav = useCallback((next: DesktopSubNavState) => {
    setSubNav((prev) => {
      if (
        prev &&
        prev.ownerId === next.ownerId &&
        prev.signature === next.signature &&
        prev.ariaLabel === next.ariaLabel
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const clearSubNav = useCallback((ownerId: string) => {
    setSubNav((prev) => (prev && prev.ownerId === ownerId ? null : prev));
  }, []);

  const stateValue = useMemo(() => ({ subNav }), [subNav]);
  const actionsValue = useMemo(
    () => ({ registerSubNav, clearSubNav }),
    [registerSubNav, clearSubNav],
  );

  return (
    <DesktopSubNavActionsContext.Provider value={actionsValue}>
      <DesktopSubNavStateContext.Provider value={stateValue}>
        {children}
      </DesktopSubNavStateContext.Provider>
    </DesktopSubNavActionsContext.Provider>
  );
};

export function useDesktopSubNav(): DesktopSubNavStateValue | null {
  return useContext(DesktopSubNavStateContext);
}

export function useDesktopSubNavActions(): DesktopSubNavActionsValue | null {
  return useContext(DesktopSubNavActionsContext);
}
