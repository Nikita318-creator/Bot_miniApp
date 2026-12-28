import { useEffect, useState } from 'react'
import { coinService, type CoinState } from '@/services/coinService'

export function useCoins(): CoinState & {
  refresh: (force?: boolean) => Promise<number>
  spend: (amount: number, meta?: { giftUrl?: string; characterId?: string }) => Promise<{ ok: boolean; balance: number; error?: string }>
} {
  const [state, setState] = useState<CoinState>(() => coinService.getState())

  useEffect(() => {
    return coinService.subscribe(setState)
  }, [])

  return {
    ...state,
    refresh: (force = false) => coinService.fetchBalance(force),
    spend: (amount, meta) => coinService.spendCoinsRemote(amount, meta),
  }
}