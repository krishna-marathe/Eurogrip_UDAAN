import React, { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Role, ScopeType } from '@udaan/shared';
import { apiFetch, ApiError } from '../lib/api';
import { clearUserOfflineDrafts } from '../lib/offlineDrafts';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email?: string | null;
  emailVerifiedAt?: string | null;
  isDemoSeed?: boolean;
  isTestAccount?: boolean;
  language: string;
  roleAssignments: Array<{
    role: Role;
    scopeType: ScopeType;
    scopeId: string;
  }>;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await apiFetch<{ user: AuthUser }>('/users/me');
        return res.user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
  });

  const logout = async () => {
    const currentUserId = data?.id;
    await apiFetch('/auth/logout', { method: 'POST' });
    await clearUserOfflineDrafts(currentUserId);
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.clear();
  };

  const refresh = async () => {
    await refetch();
  };

  return (
    <AuthContext.Provider
      value={{ user: data ?? null, isLoading, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
