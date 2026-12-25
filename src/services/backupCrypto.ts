/**
 * Secure encryption & packaging module for Akeel food history backups (.akeel).
 * Files created with this module are completely scrambled and cannot be viewed
 * or deciphered in plain text (e.g. via Notepad) without this app.
 */

const BACKUP_HEADER = 'AKEEL_ENCRYPTED_VAULT_V1';
const SECRET_SALT = 'AKEEL_DIET_BACKUP_VAULT_2026_KEY';

/**
 * Derives a consistent AES key from our internal salt using Web Crypto API.
 */
async function getCryptoKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) {
    return null;
  }
  try {
    const enc = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(SECRET_SALT),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    return await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: enc.encode('AkeelVaultSalt2026!'),
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } catch (e) {
    console.warn('[Crypto] Web Crypto subtle derivation fallback:', e);
    return null;
  }
}

// Fallback XOR-cipher with dynamic rolling key for environments without SubtleCrypto
function fallbackScramble(text: string): string {
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  const saltBytes = enc.encode(SECRET_SALT);
  const out = new Uint8Array(bytes.length);

  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 37) & 0xff);
  }

  // Convert to Base64
  let binary = '';
  for (let i = 0; i < out.length; i++) {
    binary += String.fromCharCode(out[i]);
  }
  return btoa(binary);
}

function fallbackUnscramble(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const enc = new TextEncoder();
  const saltBytes = enc.encode(SECRET_SALT);
  const out = new Uint8Array(bytes.length);

  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 37) & 0xff);
  }

  const dec = new TextDecoder();
  return dec.decode(out);
}

function bufToHex(buffer: ArrayBuffer | Uint8Array): string {
  const byteArray = new Uint8Array(buffer);
  return Array.from(byteArray)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBuf(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}

/**
 * Encrypts arbitrary backup data object into a protected .akeel string
 */
export async function encryptBackupPayload(data: unknown): Promise<string> {
  const json = JSON.stringify(data);
  const key = await getCryptoKey();

  if (key && window.crypto && window.crypto.getRandomValues) {
    try {
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const enc = new TextEncoder();
      const encoded = enc.encode(json);

      const ciphertext = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        encoded
      );

      const ivHex = bufToHex(iv);
      const cipherHex = bufToHex(ciphertext);

      return `${BACKUP_HEADER}:AES:${ivHex}:${cipherHex}`;
    } catch (e) {
      console.warn('[Crypto] Subtle encrypt failed, using obfuscation:', e);
    }
  }

  const scrambled = fallbackScramble(json);
  return `${BACKUP_HEADER}:SCRAMBLE:${scrambled}`;
}

/**
 * Decrypts a protected .akeel string back to the original backup data object
 */
export async function decryptBackupPayload<T = any>(encryptedText: string): Promise<T> {
  const trimmed = encryptedText.trim();

  if (!trimmed.startsWith(BACKUP_HEADER)) {
    throw new Error('NOT_AKEEL_FILE');
  }

  const parts = trimmed.split(':');
  if (parts.length < 3) {
    throw new Error('CORRUPTED_AKEEL_FILE');
  }

  const mode = parts[1];

  if (mode === 'AES') {
    const ivHex = parts[2];
    const cipherHex = parts[3];
    if (!ivHex || !cipherHex) {
      throw new Error('CORRUPTED_AKEEL_FILE');
    }

    const key = await getCryptoKey();
    if (!key || !window.crypto || !window.crypto.subtle) {
      throw new Error('CRYPTO_NOT_SUPPORTED');
    }

    const iv = hexToBuf(ivHex);
    const cipher = hexToBuf(cipherHex);

    try {
      const decryptedBuffer = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        cipher
      );
      const dec = new TextDecoder();
      const json = dec.decode(decryptedBuffer);
      return JSON.parse(json);
    } catch (err) {
      throw new Error('CORRUPTED_OR_TAMPERED_FILE');
    }
  } else if (mode === 'SCRAMBLE') {
    const scrambled = parts[2];
    try {
      const json = fallbackUnscramble(scrambled);
      return JSON.parse(json);
    } catch {
      throw new Error('CORRUPTED_OR_TAMPERED_FILE');
    }
  } else {
    throw new Error('UNKNOWN_ENCRYPTION_FORMAT');
  }
}

/**
 * Triggers file download in the browser for an encrypted backup
 */
export function downloadBackupFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
