const hints: Record<string, string> = {
  ENOTFOUND: 'Check the PostgreSQL hostname in the connection URL.',
  EAI_AGAIN:
    'DNS resolution failed. Check the PostgreSQL hostname and try again.',
  ENETUNREACH:
    'The database network is unreachable. Check the runtime network and database endpoint.',
  ECONNREFUSED:
    'Check the PostgreSQL endpoint, port, and whether the database is running.',
  ECONNRESET:
    'The PostgreSQL connection closed unexpectedly. Check the endpoint and database status.',
  ETIMEDOUT:
    'Check network access to the PostgreSQL endpoint. Verify that the endpoint supports the available IP protocol.',
  DEPTH_ZERO_SELF_SIGNED_CERT:
    'Configure the PostgreSQL CA in the runtime trust store.',
  SELF_SIGNED_CERT_IN_CHAIN:
    'Configure the PostgreSQL CA in the runtime trust store.',
  UNABLE_TO_VERIFY_LEAF_SIGNATURE:
    'Configure the PostgreSQL CA in the runtime trust store.',
  UNABLE_TO_GET_ISSUER_CERT:
    'Configure the PostgreSQL CA in the runtime trust store.',
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY:
    'Configure the PostgreSQL CA in the runtime trust store.',
  ERR_TLS_CERT_ALTNAME_INVALID:
    'Check that the configured hostname matches the PostgreSQL TLS certificate.',
  CERT_HAS_EXPIRED:
    'The PostgreSQL endpoint presented an expired TLS certificate.',
  '28P01':
    'Check the PostgreSQL username and password. Use the full username shown for the pooler.',
  '28000': 'Check the PostgreSQL username and connection settings.',
  '3D000': 'Check the database name in the PostgreSQL connection URL.',
  '42P01': 'Check the configured schema and whether migrations completed.',
  '42501':
    'Check that the PostgreSQL account can manage the application schema and its migration history.',
}

export function migrationFailure(
  error: unknown,
  phase: 'configuration' | 'migration' | 'startup',
) {
  if (phase === 'configuration') {
    return 'Invalid database connection configuration. Check DATABASE_URL and use sslmode=verify-full for hosted PostgreSQL.'
  }

  const operation =
    phase === 'migration' ? 'Database migrations' : 'Startup database check'
  if (error instanceof Error) {
    const { code } = error as Error & { code?: unknown }
    if (typeof code === 'string' && Object.hasOwn(hints, code)) {
      return `${operation} failed (${code}). ${hints[code]}`
    }
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) {
      return `${operation} failed (PostgreSQL SQLSTATE ${code}). Check the application schema and migration history.`
    }
    if (error.message === 'Connection terminated due to connection timeout') {
      return `${operation} timed out while connecting. Check network access and endpoint compatibility with the available IP protocol.`
    }
  }

  return `${operation} failed. Check the database connection and schema permissions.`
}
