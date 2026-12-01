import type { HouseProject } from '../types/house';
import { MAX_IMPORT_BYTES, parseHouseProject } from './parser';

const HASH_PREFIX = '#plan=';
const MAX_COMPRESSED_CHARS = 180_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function gzipCompress(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function gzipDecompress(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_IMPORT_BYTES) {
      await reader.cancel();
      throw new Error('Decompressed share link exceeds maximum allowed project size.');
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Encodes a HouseProject into a shareable read-only URL (no server required).
 */
export async function createShareableUrl(project: HouseProject): Promise<string> {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(project));
  let payload: string;
  if (typeof CompressionStream !== 'undefined') {
    const gz = await gzipCompress(jsonBytes);
    payload = `gz.${bytesToBase64Url(gz)}`;
  } else {
    payload = `raw.${bytesToBase64Url(jsonBytes)}`;
  }

  const base = `${window.location.origin}${window.location.pathname}?mode=read`;
  return `${base}${HASH_PREFIX}${payload}`;
}

/**
 * Attempts to read & strictly parse a shared HouseProject from window.location.hash.
 */
export async function loadProjectFromUrlHash(hash: string): Promise<HouseProject | null> {
  if (!hash.startsWith(HASH_PREFIX)) return null;
  const encoded = hash.slice(HASH_PREFIX.length);
  if (!encoded || encoded.length > MAX_COMPRESSED_CHARS) {
    throw new Error('Share link payload is invalid or too large.');
  }

  let jsonBytes: Uint8Array;
  if (encoded.startsWith('gz.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser does not support compressed share links.');
    }
    const gzBytes = base64UrlToBytes(encoded.slice(3));
    jsonBytes = await gzipDecompress(gzBytes);
  } else if (encoded.startsWith('raw.')) {
    jsonBytes = base64UrlToBytes(encoded.slice(4));
  } else {
    throw new Error('Unknown share link encoding format.');
  }

  const text = new TextDecoder().decode(jsonBytes);
  return parseHouseProject(text);
}
