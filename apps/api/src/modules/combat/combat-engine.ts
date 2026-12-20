export type Actor = 'player' | 'enemy'
type Pair = Record<Actor, number>

export function damage(strength: number, defense: number) {
  return Math.max(0.25, ((10 * strength) / 30) * (60 / (defense + 60)))
}

export function remainingHp(hp: number, damage: number) {
  const remaining = hp - damage
  return remaining <= 1e-9 ? 0 : remaining
}

export function fleeChance(player: number, enemy: number) {
  return Math.min(85, Math.max(15, 50 + 1.5 * (player - enemy)))
}

export function interval(speed: number) {
  return (1500 * (speed + 30)) / speed
}

export interface Initiative {
  from: Pair
  to: Pair
  startedAt: number
  readyAt: number
  actor: Actor
  tie: Actor
}

export function schedule(
  from: Pair,
  speeds: Pair,
  startedAt: number,
  tie: Actor,
): Initiative {
  const player = (1 - from.player) * interval(speeds.player)
  const enemy = (1 - from.enemy) * interval(speeds.enemy)
  const sameTime = Math.abs(player - enemy) < 1e-7
  const equal = sameTime && speeds.player === speeds.enemy
  const actor = equal
    ? tie
    : (sameTime ? speeds.player > speeds.enemy : player < enemy)
      ? 'player'
      : 'enemy'
  const elapsed = Math.min(player, enemy)
  const to = {
    player: Math.min(1, from.player + elapsed / interval(speeds.player)),
    enemy: Math.min(1, from.enemy + elapsed / interval(speeds.enemy)),
  }
  to[actor] = 1
  if (sameTime) to.player = to.enemy = 1
  return {
    from,
    to,
    startedAt,
    readyAt: startedAt + elapsed,
    actor,
    tie: equal ? (tie === 'player' ? 'enemy' : 'player') : tie,
  }
}

export function afterTurn(plan: Initiative, speeds: Pair, now: number) {
  return schedule({ ...plan.to, [plan.actor]: 0 }, speeds, now, plan.tie)
}
