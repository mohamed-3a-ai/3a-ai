import { trialLockApplies } from '../src/lib/trial-lock.ts'
const cases: [string, { plan: string; isOwner: boolean }, boolean][] = [
  ['owner flag', { plan: 'trial', isOwner: true }, false],
  ['owner plan', { plan: 'owner', isOwner: false }, false],
  ['monthly', { plan: 'monthly', isOwner: false }, false],
  ['lifetime gift', { plan: 'lifetime', isOwner: false }, false],
  ['plain trial', { plan: 'trial', isOwner: false }, true],
]
let bad = 0
for (const [n, p, want] of cases) {
  if (trialLockApplies(p) !== want) { console.error('FAIL', n); bad++ }
}
if (bad) process.exit(1)
console.log('trial-lock tests passed')
