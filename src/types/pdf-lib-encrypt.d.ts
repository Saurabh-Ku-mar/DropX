declare module 'pdf-lib-encrypt' {
  import type * as pdfLib from 'pdf-lib';

  export interface LockOptions {
    algo?: 'aes256' | 'rc4';
    permissions?: number;
  }

  export function configure(module: typeof pdfLib): void;
  export function lock(
    plainBytes: Uint8Array,
    password: string,
    opts?: LockOptions
  ): Promise<Uint8Array>;
  export function unlockInPlace(
    pdfDoc: pdfLib.PDFDocument,
    password: string
  ): Promise<boolean>;
}
