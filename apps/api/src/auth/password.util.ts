import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

const BCRYPT_MAX_BYTES = 72;
const SHA256_PREFIX = 'sha256$';

/**
 * Hash passwords without silent 72-byte bcrypt truncation.
 * Passwords <= 72 UTF-8 bytes use standard bcrypt directly (compatible with existing seeded hashes).
 * Longer passphrases are pre-hashed with SHA-256 (64 hex bytes) before bcrypt.
 */
export async function hashPassword(rawPassword: string): Promise<string> {
  if (Buffer.byteLength(rawPassword, 'utf8') > BCRYPT_MAX_BYTES) {
    const digest = crypto
      .createHash('sha256')
      .update(rawPassword, 'utf8')
      .digest('hex');
    const hashed = await bcrypt.hash(digest, 10);
    return `${SHA256_PREFIX}${hashed}`;
  }
  return bcrypt.hash(rawPassword, 10);
}

export async function verifyPassword(
  rawPassword: string,
  storedHash: string,
): Promise<boolean> {
  if (storedHash.startsWith(SHA256_PREFIX)) {
    const digest = crypto
      .createHash('sha256')
      .update(rawPassword, 'utf8')
      .digest('hex');
    return bcrypt.compare(digest, storedHash.slice(SHA256_PREFIX.length));
  }
  return bcrypt.compare(rawPassword, storedHash);
}
