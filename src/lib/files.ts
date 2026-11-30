import { MAX_FILE_BYTES } from './crypto.ts';

export const SAVE_FILE_NAME = 'achievements-steam.dat';

export interface LoadedFile {
  name: string;
  bytes: Uint8Array;
}

export async function readLocalFile(file: File): Promise<LoadedFile> {
  if (file.size > MAX_FILE_BYTES) throw new Error('That file is far too large to be an achievements-steam.dat.');
  return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}

export function downloadSaveFile(bytes: Uint8Array<ArrayBuffer>): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = SAVE_FILE_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));
