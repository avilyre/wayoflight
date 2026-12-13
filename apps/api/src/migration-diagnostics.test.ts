import { describe, expect, it } from 'vitest'
import { migrationFailure } from './migration-diagnostics.js'

describe('migration diagnostics', () => {
  it.each([
    '28P01',
    '42501',
    'ENETUNREACH',
    'SELF_SIGNED_CERT_IN_CHAIN',
    '42P07',
  ])('reports %s without including the original error message', (code) => {
    const error = Object.assign(new Error('sensitive connection details'), {
      code,
    })
    const message = migrationFailure(error, 'migration')
    expect(message).toContain(code)
    expect(message).not.toContain('sensitive connection details')
  })

  it('hides invalid connection input and arbitrary error messages', () => {
    const error = Object.assign(new Error('sensitive connection details'), {
      code: 'do not log arbitrary error codes',
    })
    expect(migrationFailure(error, 'configuration')).toContain(
      'sslmode=verify-full',
    )
    expect(migrationFailure(error, 'migration')).not.toMatch(
      /sensitive|arbitrary/,
    )
  })

  it('identifies startup TLS failures without logging connection details', () => {
    const error = Object.assign(new Error('sensitive connection details'), {
      code: 'SELF_SIGNED_CERT_IN_CHAIN',
    })
    const message = migrationFailure(error, 'startup')
    expect(message).toContain('Startup database check failed')
    expect(message).toContain('SELF_SIGNED_CERT_IN_CHAIN')
    expect(message).not.toContain('sensitive connection details')
  })

  it('diagnoses connection timeouts', () => {
    const error = new Error('Connection terminated due to connection timeout')
    expect(migrationFailure(error, 'migration')).toContain('timed out')
  })
})
