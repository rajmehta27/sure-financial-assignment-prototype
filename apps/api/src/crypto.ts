import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

/** Encrypts identifiers with AES-256-GCM and derives separate keys for encryption and lookup. */
export function createVault(appKeyHex: string) {
  const derive = (purpose: string) =>
    Buffer.from(hkdfSync('sha256', Buffer.from(appKeyHex, 'hex'), '', purpose, 32));
  const encryptionKey = derive('email-encryption');
  const lookupKey = derive('email-lookup');

  return {
    encrypt(text: string): string {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
      const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
    },
    decrypt(value: string): string {
      const raw = Buffer.from(value, 'base64');
      const decipher = createDecipheriv('aes-256-gcm', encryptionKey, raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    },
    lookup: (text: string) => createHmac('sha256', lookupKey).update(text).digest('hex'),
  };
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
