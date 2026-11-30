// Application-layer Web Crypto API helpers (ECDH P-256 + HKDF + AES-256-GCM)
// Supplements WebRTC DTLS-SRTP transport encryption when E2EE is enabled.

export function isWebCryptoAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

export async function generateEcdhKeyPair(): Promise<CryptoKeyPair> {
  return window.crypto.subtle.generateKey(
    {
      name: 'ECDH',
      namedCurve: 'P-256',
    },
    false,
    ['deriveBits']
  );
}

export async function exportPublicKeyJwk(publicKey: CryptoKey): Promise<JsonWebKey> {
  return window.crypto.subtle.exportKey('jwk', publicKey);
}

export async function deriveAesGcmKey(
  localPrivateKey: CryptoKey,
  remotePublicJwk: JsonWebKey,
  sessionId: string
): Promise<CryptoKey> {
  const remotePublicKey = await window.crypto.subtle.importKey(
    'jwk',
    remotePublicJwk,
    {name: 'ECDH', namedCurve: 'P-256'},
    false,
    []
  );

  const sharedBits = await window.crypto.subtle.deriveBits(
    {name: 'ECDH', public: remotePublicKey},
    localPrivateKey,
    256
  );

  const hkdfBaseKey = await window.crypto.subtle.importKey(
    'raw',
    sharedBits,
    'HKDF',
    false,
    ['deriveKey']
  );

  const enc = new TextEncoder();
  return window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: enc.encode(`dropx-e2ee-${sessionId}`),
      info: enc.encode('dropx-aes-gcm-v1'),
    },
    hkdfBaseKey,
    {name: 'AES-GCM', length: 256},
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptChunk(
  aesKey: CryptoKey,
  plaintext: ArrayBuffer
): Promise<Uint8Array> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await window.crypto.subtle.encrypt(
    {name: 'AES-GCM', iv},
    aesKey,
    plaintext
  );
  const out = new Uint8Array(12 + encrypted.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(encrypted), 12);
  return out;
}

export async function decryptChunk(
  aesKey: CryptoKey,
  payload: Uint8Array
): Promise<Uint8Array> {
  if (payload.byteLength < 13) {
    throw new Error('Encrypted chunk is malformed');
  }
  const iv = payload.slice(0, 12);
  const ciphertext = payload.slice(12);
  const plain = await window.crypto.subtle.decrypt(
    {name: 'AES-GCM', iv},
    aesKey,
    ciphertext
  );
  return new Uint8Array(plain);
}
