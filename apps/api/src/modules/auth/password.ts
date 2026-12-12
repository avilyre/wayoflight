import { argon2, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(argon2)
const parameters = {
  parallelism: 1,
  memory: 19 * 1024,
  passes: 2,
  tagLength: 32,
}
const prefix = '$argon2id$v=19$m=19456,t=2,p=1'

async function key(password: string, nonce: Buffer) {
  return derive('argon2id', { ...parameters, nonce, message: password })
}

export async function hashPassword(password: string) {
  const nonce = randomBytes(16)
  const hash = await key(password, nonce)
  return `${prefix}$${nonce.toString('base64url')}$${hash.toString('base64url')}`
}

export async function verifyPassword(
  password: string,
  stored: string | undefined,
) {
  // An unknown user still incurs one password derivation.
  const [, algorithm, version, cost, salt, digest] = stored?.split('$') ?? []
  const valid = `$${algorithm}$${version}$${cost}` === prefix && salt && digest
  const nonce = valid ? Buffer.from(salt, 'base64url') : Buffer.alloc(16)
  const hash = await key(password, nonce)
  const expected = valid ? Buffer.from(digest, 'base64url') : Buffer.alloc(32)
  return (
    expected.length === hash.length &&
    timingSafeEqual(expected, hash) &&
    Boolean(valid)
  )
}
