import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { configureApiAuth } from '@/lib/api'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      facility: null,

      setSession: ({ token, user, facility }) => {
        set({ token, user, facility })
      },

      updateUser: (updatedUser) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...updatedUser } : updatedUser,
        }))
      },

      clearSession: () => {
        set({ token: null, user: null, facility: null })
      },

      isAuthenticated: () => Boolean(get().token && get().user),
    }),
    {
      name: 'palung-auth-storage',
      onRehydrateStorage: () => (state) => {
        if (
          import.meta.env.VITE_USE_MOCK !== 'true' &&
          state?.token?.startsWith('sim-sanctum-token-')
        ) {
          state.clearSession()
        }
      },
    },
  ),
)

configureApiAuth({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => {
    useAuthStore.getState().clearSession()
  },
})
