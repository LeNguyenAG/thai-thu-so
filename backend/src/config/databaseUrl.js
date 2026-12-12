const CLOUD_TLS_HOST_SUFFIXES = [
  '.tidbcloud.com',
  '.aivencloud.com',
  '.psdb.cloud',
  '.rds.amazonaws.com',
  '.mysql.database.azure.com',
];

function isTruthyFlag(value) {
  if (value === undefined || value === null) return false;
  const normalized = String(value).trim().toLowerCase();
  return ['1', 'true', 'yes', 'on', 'require', 'required', 'strict'].includes(normalized);
}

function isFalsyFlag(value) {
  if (value === undefined || value === null) return false;
  const normalized = String(value).trim().toLowerCase();
  return ['0', 'false', 'no', 'off', 'disable', 'disabled'].includes(normalized);
}

export function shouldRequireDatabaseTls(rawUrl, dbSslFlag = process.env.DB_SSL) {
  if (!rawUrl) return false;
  if (isFalsyFlag(dbSslFlag)) return false;

  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';

    if (parsed.searchParams.has('sslaccept') || parsed.searchParams.has('ssl-mode') || parsed.searchParams.has('sslcert')) {
      return true;
    }

    if (CLOUD_TLS_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
      return true;
    }

    if (isTruthyFlag(dbSslFlag) && !isLocalHost) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function normalizeDatabaseUrl(rawUrl, dbSslFlag = process.env.DB_SSL) {
  if (!rawUrl) return rawUrl;

  try {
    const parsed = new URL(rawUrl);
    if (!shouldRequireDatabaseTls(rawUrl, dbSslFlag)) {
      return rawUrl;
    }

    if (!parsed.searchParams.has('sslaccept')) {
      parsed.searchParams.set('sslaccept', 'strict');
    }

    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function buildMysql2SslConfig(rawUrl, dbSslFlag = process.env.DB_SSL) {
  if (!shouldRequireDatabaseTls(rawUrl, dbSslFlag)) {
    return undefined;
  }

  try {
    const parsed = new URL(rawUrl);
    const sslAccept = (parsed.searchParams.get('sslaccept') || 'strict').toLowerCase();
    return {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: sslAccept !== 'accept_invalid_certs',
    };
  } catch {
    return {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
    };
  }
}
