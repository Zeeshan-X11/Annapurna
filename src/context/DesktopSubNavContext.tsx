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

export interface PendingSubNavJump {
  id: string;
  nonce: number;
}

interface DesktopSubNavStateValue {
  subNav: DesktopSubNavState | null;
  pendingJump: PendingSubNavJump | null;
}

interface DesktopSubNavActionsValue {
  registerSubNav: (next: DesktopSubNavState) => void;
  clearSubNav: (ownerId: string) => void;
  requestSubNavJump: (id: string) => void;
  clearPendingSubNavJump: () => void;
}

const DesktopSubNavStateContext = createContext<DesktopSubNavStateValue | null>(null);
const DesktopSubNavActionsContext = createContext<DesktopSubNavActionsValue | null>(
  null,
);

export const DesktopSubNavProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [subNav, setSubNav] = useState<DesktopSubNavState | null>(null);
  const [pendingJump, setPendingJump] = useState<PendingSubNavJump | null>(null);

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

  const requestSubNavJump = useCallback((id: string) => {
    setPendingJump({ id, nonce: Date.now() + Math.random() });
  }, []);

  const clearPendingSubNavJump = useCallback(() => {
    setPendingJump(null);
  }, []);

  const stateValue = useMemo(
    () => ({ subNav, pendingJump }),
    [subNav, pendingJump],
  );
  const actionsValue = useMemo(
    () => ({
      registerSubNav,
      clearSubNav,
      requestSubNavJump,
      clearPendingSubNavJump,
    }),
    [registerSubNav, clearSubNav, requestSubNavJump, clearPendingSubNavJump],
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
