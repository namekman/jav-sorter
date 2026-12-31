import { createServerFn } from '@tanstack/react-start'
import { listProviderStats } from '@/lib/provider-stats'

export const getProviderStatsFn = createServerFn({ method: 'GET' }).handler(
  () => listProviderStats(),
)
