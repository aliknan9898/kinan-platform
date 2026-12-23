'use strict';

const { createCipheriv, createDecipheriv, randomBytes } = require('node:crypto');

function createSecretStore(pool, masterKey) {
  if (!Buffer.isBuffer(masterKey) || masterKey.length !== 32) throw new TypeError('Expected a 32-byte master key');
  const key = Buffer.from(masterKey);
  return {
    async resolve(ref) {
      const { rows: [record] } = await pool.query(
        'SELECT iv,tag,ciphertext FROM ai_provider_secrets WHERE secret_ref=$1', [ref]);
      if (!record) return undefined;
      const cipher = createDecipheriv('aes-256-gcm', key, record.iv);
      cipher.setAAD(Buffer.from(ref));
      cipher.setAuthTag(record.tag);
      return Buffer.concat([cipher.update(record.ciphertext), cipher.final()]).toString('utf8');
    },
    async rotate(client, ref, secret) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(Buffer.from(ref));
      const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
      await client.query(`INSERT INTO ai_provider_secrets (secret_ref,iv,tag,ciphertext) VALUES ($1,$2,$3,$4)
        ON CONFLICT(secret_ref) DO UPDATE SET iv=EXCLUDED.iv, tag=EXCLUDED.tag,
        ciphertext=EXCLUDED.ciphertext,updated_at=clock_timestamp()`,
      [ref, iv, cipher.getAuthTag(), encrypted]);
    }
  };
}

module.exports = { createSecretStore };
