// The free-trial rules (one trial per device/IP, trial clock, trial message cap) apply ONLY to plain trial accounts.
// Owner, monthly, lifetime (gift) accounts are never touched by them. Keep every trial/IP check behind this function.
export function trialLockApplies(p: { plan: string; isOwner: boolean }): boolean {
  if (p.isOwner) return false
  return p.plan === 'trial'
}
