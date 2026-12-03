import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { SellerProfileDto, SellerStatus, SellerWorkspace } from '@/api/types';
import { sellerApi } from '@/api/seller';
import { storage } from '@/services/storage';
import { useAuth } from './AuthContext';

export interface SellerContextType {
  sellerProfile: SellerProfileDto | null;
  isSeller: boolean;
  isApprovedSeller: boolean;
  sellerStatus: SellerStatus | null;
  activeWorkspace: SellerWorkspace;
  isLoading: boolean;
  switchWorkspace: (target: SellerWorkspace) => Promise<void>;
  refreshSellerProfile: () => Promise<SellerProfileDto | null>;
}

const SellerContext = createContext<SellerContextType | undefined>(undefined);

export const SellerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [sellerProfile, setSellerProfile] = useState<SellerProfileDto | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<SellerWorkspace>('CUSTOMER');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Load saved active workspace preference on startup
  useEffect(() => {
    let mounted = true;
    async function loadWorkspacePreference() {
      try {
        const stored = await storage.getActiveWorkspace();
        if (mounted && stored) {
          setActiveWorkspace(stored);
        }
      } catch {
        // Fallback to customer default
      }
    }
    loadWorkspacePreference();
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch or sync seller profile when authentication state changes
  const refreshSellerProfile = useCallback(async (): Promise<SellerProfileDto | null> => {
    if (!isAuthenticated) {
      setSellerProfile(null);
      return null;
    }

    try {
      setIsLoading(true);
      const profile = await sellerApi.getProfile();
      setSellerProfile(profile);
      return profile;
    } catch {
      // Non-blocking, fallback to null
      setSellerProfile(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshSellerProfile();
    } else {
      setSellerProfile(null);
      setActiveWorkspace('CUSTOMER');
      setIsLoading(false);
    }
  }, [isAuthenticated, refreshSellerProfile]);

  const switchWorkspace = useCallback(
    async (target: SellerWorkspace) => {
      setActiveWorkspace(target);
      await storage.saveActiveWorkspace(target);
    },
    []
  );

  const isSeller = Boolean(
    sellerProfile !== null ||
    user?.role === 'SELLER'
  );

  const isApprovedSeller = Boolean(
    sellerProfile?.status === SellerStatus.APPROVED ||
    (user?.role === 'SELLER' && sellerProfile?.status !== SellerStatus.REJECTED && sellerProfile?.status !== SellerStatus.SUSPENDED && sellerProfile?.status !== SellerStatus.BLOCKED)
  );

  const sellerStatus = sellerProfile?.status || (user?.role === 'SELLER' ? SellerStatus.APPROVED : null);

  return (
    <SellerContext.Provider
      value={{
        sellerProfile,
        isSeller,
        isApprovedSeller,
        sellerStatus,
        activeWorkspace,
        isLoading,
        switchWorkspace,
        refreshSellerProfile,
      }}
    >
      {children}
    </SellerContext.Provider>
  );
};

export const useSeller = (): SellerContextType => {
  const context = useContext(SellerContext);
  if (!context) {
    throw new Error('useSeller must be used within a SellerProvider');
  }
  return context;
};
