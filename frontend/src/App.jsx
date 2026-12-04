import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppRouter } from '@/routes/AppRouter'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={200}>
          <AppRouter />
          <Toaster
            position="top-right"
            duration={2500}
            offset={{ top: 72, right: 16 }}
            mobileOffset={{ top: 72, right: 16, left: 16 }}
            closeButton
            toastOptions={{
              style: {
                fontFamily: '"Urbanist", system-ui, sans-serif',
                borderRadius: '6px',
              },
            }}
          />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}
