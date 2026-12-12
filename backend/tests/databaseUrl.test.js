import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMysql2SslConfig,
  normalizeDatabaseUrl,
  shouldRequireDatabaseTls,
} from '../src/config/databaseUrl.js';

test('auto-enables strict TLS for TiDB Cloud URLs even without query params', () => {
  const raw = 'mysql://user.root:pass@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/thai_thu_so';
  assert.equal(shouldRequireDatabaseTls(raw, undefined), true);
  assert.equal(
    normalizeDatabaseUrl(raw, undefined),
    'mysql://user.root:pass@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/thai_thu_so?sslaccept=strict',
  );
  assert.deepEqual(buildMysql2SslConfig(raw, undefined), {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  });
});

test('does not force TLS on localhost MySQL even when DB_SSL=true', () => {
  const local = 'mysql://root:123456@127.0.0.1:3306/thai_thu_so';
  assert.equal(shouldRequireDatabaseTls(local, 'true'), false);
  assert.equal(normalizeDatabaseUrl(local, 'true'), local);
  assert.equal(buildMysql2SslConfig(local, 'true'), undefined);
});

test('respects explicit DB_SSL=true on remote hosts and preserves existing sslaccept', () => {
  const remote = 'mysql://u:p@db.example.com:3306/thai_thu_so?sslaccept=accept_invalid_certs';
  assert.equal(shouldRequireDatabaseTls(remote, 'true'), true);
  assert.equal(normalizeDatabaseUrl(remote, 'true'), remote);
  assert.deepEqual(buildMysql2SslConfig(remote, 'true'), {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: false,
  });
});
