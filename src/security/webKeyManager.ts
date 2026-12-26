/**
 * Web Key Manager (PBKDF2 + AES-GCM 256-bit Key Wrapping)
 *
 * Manages local-first encryption keys in the browser using the Web Crypto API:
 * - A random 256-bit Data Encryption Key (DEK) is wrapped twice:
 *   1) by a Key Encryption Key derived from the user's PIN/Master Password
 *   2) by a Key Encryption Key derived from a 24-char Recovery Key
 * - The unwrapped DEK lives exclusively in RAM while the session is unlocked.
 * - Calling `lock()` immediately discards the DEK from RAM.
 */

const META_STORAGE_KEY = 'rcu_web_security_meta_v1';
const PBKDF2_ITERATIONS = 150_000;
const CIPHER_PREFIX = 'v1:';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type WebSecurityMode = 'uninitialized' | 'protected' | 'unprotected';

export interface WebSecurityMeta {
  version: 1;
  mode: 'protected' | 'unprotected';
  iterations: number;
  pinSalt?: string;
  wrappedDekByPin?: string;
  recoverySalt?: string;
  wrappedDekByRecovery?: string;
}

export interface KeyMetaStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const defaultMetaStorage: KeyMetaStorage = {
  getItem(key: string): string | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota errors
    }
  },
  removeItem(key: string): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  },
};

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this context.');
  }
  return globalThis.crypto.subtle;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  if (typeof globalThis.crypto === 'undefined') {
    throw new Error('Web Crypto API (crypto.getRandomValues) is unavailable.');
  }
  const bytes = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

function encodeUtf8(text: string): Uint8Array<ArrayBuffer> {
  return toArrayBufferBytes(new TextEncoder().encode(text));
}

function toArrayBufferBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
}

function decodeUtf8(bytes: ArrayBuffer | Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export async function deriveAesKeyFromSecret(
  secret: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const baseKey = await subtle.importKey(
    'raw',
    encodeUtf8(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBytesWithKey(
  key: CryptoKey,
  plaintextBytes: Uint8Array
): Promise<string> {
  const subtle = getSubtle();
  const iv = getRandomBytes(12);
  const ciphertext = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    toArrayBuffer(plaintextBytes)
  );
  const combined = new Uint8Array(new ArrayBuffer(iv.length + ciphertext.byteLength));
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return toBase64(combined);
}

export async function decryptBytesWithKey(
  key: CryptoKey,
  encodedPayload: string
): Promise<Uint8Array<ArrayBuffer>> {
  const subtle = getSubtle();
  const combined = fromBase64(encodedPayload);
  if (combined.length <= 12) {
    throw new Error('Invalid encrypted payload.');
  }
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const plaintext = await subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    toArrayBuffer(ciphertext)
  );
  return toArrayBufferBytes(new Uint8Array(plaintext));
}

export async function encryptTextWithPassphrase(
  plaintext: string,
  passphrase: string
): Promise<{ salt: string; iterations: number; payload: string }> {
  const salt = getRandomBytes(16);
  const key = await deriveAesKeyFromSecret(passphrase, salt, PBKDF2_ITERATIONS);
  const payload = await encryptBytesWithKey(key, encodeUtf8(plaintext));
  return {
    salt: toBase64(salt),
    iterations: PBKDF2_ITERATIONS,
    payload,
  };
}

export async function decryptTextWithPassphrase(
  payload: string,
  passphrase: string,
  saltB64: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<string> {
  const salt = fromBase64(saltB64);
  const key = await deriveAesKeyFromSecret(passphrase, salt, iterations);
  const bytes = await decryptBytesWithKey(key, payload);
  return decodeUtf8(bytes);
}

function generateRecoveryKeyString(): string {
  const random = getRandomBytes(24);
  let raw = '';
  for (let i = 0; i < 24; i++) {
    raw += RECOVERY_ALPHABET[random[i] % RECOVERY_ALPHABET.length];
  }
  return raw.match(/.{1,4}/g)?.join('-') ?? raw;
}

function normalizeRecoveryKey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function createWebKeyManager(storage: KeyMetaStorage = defaultMetaStorage) {
  let activeDek: CryptoKey | null = null;

  function readMeta(): WebSecurityMeta | null {
    const raw = storage.getItem(META_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as WebSecurityMeta;
      if (parsed && parsed.version === 1) return parsed;
      return null;
    } catch {
      return null;
    }
  }

  function writeMeta(meta: WebSecurityMeta): void {
    storage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  }

  async function importDek(rawDek: Uint8Array): Promise<CryptoKey> {
    const subtle = getSubtle();
    return subtle.importKey(
      'raw',
      toArrayBuffer(rawDek),
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  return {
    getSecurityMode(): WebSecurityMode {
      const meta = readMeta();
      if (!meta) return 'uninitialized';
      return meta.mode;
    },

    isUnlocked(): boolean {
      const mode = this.getSecurityMode();
      if (mode === 'unprotected') return true;
      if (mode === 'uninitialized') return false;
      return activeDek !== null;
    },

    lock(): void {
      activeDek = null;
    },

    async setupProtected(pin: string): Promise<{ recoveryKey: string }> {
      if (!pin || pin.trim().length < 4) {
        throw new Error('PIN must have at least 4 characters.');
      }
      const rawDek = getRandomBytes(32);
      const pinSalt = getRandomBytes(16);
      const recoverySalt = getRandomBytes(16);
      const recoveryKey = generateRecoveryKeyString();

      const kekPin = await deriveAesKeyFromSecret(pin, pinSalt, PBKDF2_ITERATIONS);
      const kekRecovery = await deriveAesKeyFromSecret(
        normalizeRecoveryKey(recoveryKey),
        recoverySalt,
        PBKDF2_ITERATIONS
      );

      const wrappedDekByPin = await encryptBytesWithKey(kekPin, rawDek);
      const wrappedDekByRecovery = await encryptBytesWithKey(kekRecovery, rawDek);

      activeDek = await importDek(rawDek);
      rawDek.fill(0);

      writeMeta({
        version: 1,
        mode: 'protected',
        iterations: PBKDF2_ITERATIONS,
        pinSalt: toBase64(pinSalt),
        wrappedDekByPin,
        recoverySalt: toBase64(recoverySalt),
        wrappedDekByRecovery,
      });

      return { recoveryKey };
    },

    setupUnprotected(): void {
      activeDek = null;
      writeMeta({
        version: 1,
        mode: 'unprotected',
        iterations: PBKDF2_ITERATIONS,
      });
    },

    async unlockWithPin(pin: string): Promise<boolean> {
      const meta = readMeta();
      if (!meta || meta.mode !== 'protected' || !meta.pinSalt || !meta.wrappedDekByPin) {
        return false;
      }
      try {
        const kekPin = await deriveAesKeyFromSecret(
          pin,
          fromBase64(meta.pinSalt),
          meta.iterations || PBKDF2_ITERATIONS
        );
        const rawDek = await decryptBytesWithKey(kekPin, meta.wrappedDekByPin);
        activeDek = await importDek(rawDek);
        rawDek.fill(0);
        return true;
      } catch {
        activeDek = null;
        return false;
      }
    },

    async resetPinWithRecoveryKey(recoveryKey: string, newPin: string): Promise<boolean> {
      if (!newPin || newPin.trim().length < 4) {
        return false;
      }
      const meta = readMeta();
      if (
        !meta ||
        meta.mode !== 'protected' ||
        !meta.recoverySalt ||
        !meta.wrappedDekByRecovery
      ) {
        return false;
      }
      try {
        const kekRecovery = await deriveAesKeyFromSecret(
          normalizeRecoveryKey(recoveryKey),
          fromBase64(meta.recoverySalt),
          meta.iterations || PBKDF2_ITERATIONS
        );
        const rawDek = await decryptBytesWithKey(kekRecovery, meta.wrappedDekByRecovery);

        const newPinSalt = getRandomBytes(16);
        const newKekPin = await deriveAesKeyFromSecret(
          newPin,
          newPinSalt,
          meta.iterations || PBKDF2_ITERATIONS
        );
        const newWrappedDekByPin = await encryptBytesWithKey(newKekPin, rawDek);

        activeDek = await importDek(rawDek);
        rawDek.fill(0);

        writeMeta({
          ...meta,
          pinSalt: toBase64(newPinSalt),
          wrappedDekByPin: newWrappedDekByPin,
        });

        return true;
      } catch {
        return false;
      }
    },

    async encryptString(plaintext: string): Promise<string> {
      const mode = this.getSecurityMode();
      if (mode === 'unprotected' || mode === 'uninitialized') return plaintext;
      if (!activeDek) {
        throw new Error('Web storage is locked.');
      }
      const encrypted = await encryptBytesWithKey(activeDek, encodeUtf8(plaintext));
      return `${CIPHER_PREFIX}${encrypted}`;
    },

    async decryptString(payload: string): Promise<string> {
      if (!payload.startsWith(CIPHER_PREFIX)) {
        return payload;
      }
      if (!activeDek) {
        throw new Error('Web storage is locked.');
      }
      const raw = await decryptBytesWithKey(activeDek, payload.slice(CIPHER_PREFIX.length));
      return decodeUtf8(raw);
    },

    clearSecurityMeta(): void {
      activeDek = null;
      storage.removeItem(META_STORAGE_KEY);
    },
  };
}

export const webKeyManager = createWebKeyManager();
