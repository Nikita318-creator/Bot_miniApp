import { useEffect, useState } from 'react'
import { subscriptionService, type SubscriptionState } from '@/services/subscriptionService'

export function useSubscription(): SubscriptionState & {
  refresh: (force?: boolean) => Promise<boolean>
} {
  const [state, setState] = useState<SubscriptionState>(() => subscriptionService.getState())

  useEffect(() => {
    return subscriptionService.subscribe(setState)
  }, [])

  return {
    ...state,
    refresh: (force = false) => subscriptionService.checkSubscriptionStatus(force),
  }
}