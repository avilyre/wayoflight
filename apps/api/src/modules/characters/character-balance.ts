export const characterBalance = {
  levelCap: 30,
  experiencePerLevel: 20,
  initial: { maxHp: 100, strength: 30, defense: 30, speed: 30 },
  perLevel: { maxHp: 4, strength: 0.5, defense: 0.25 },
  minimum: { strength: 0, defense: 0, speed: 1 },
} as const
