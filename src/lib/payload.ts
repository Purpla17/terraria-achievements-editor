/**
 * The decrypted payload. Terraria itself writes BSON (binary JSON). Plain UTF-8
 * JSON text is accepted too. Whatever format came in is the format written out.
 */
import { decodeBson, encodeBson, pathKey, type BsonNumberType, type JsonObject, type NumberTypeResolver } from './bson.ts';

export type PayloadFormat = 'bson' | 'json';

export interface Payload {
  format: PayloadFormat;
  data: JsonObject;
  /** BSON only: original numeric wire types. */
  numberTypes: Map<string, BsonNumberType>;
}

const isPlainObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parsePayload(plain: Uint8Array): Payload {
  if (plain.length >= 5 && new DataView(plain.buffer, plain.byteOffset, 4).getInt32(0, true) === plain.length) {
    const { value, numberTypes } = decodeBson(plain);
    return { format: 'bson', data: value, numberTypes };
  }
  // The decoder strips a leading UTF-8 byte-order mark by default.
  const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plain));
  if (!isPlainObject(data)) throw new Error('Payload is not a JSON object.');
  return { format: 'json', data, numberTypes: new Map() };
}

/**
 * @param payload the parsed original, which supplies the format and number types
 * @param data the (possibly edited) document to write
 * @param fallback wire type for numbers that did not exist in the original
 */
export function serializePayload(
  payload: Payload,
  data: JsonObject = payload.data,
  fallback?: NumberTypeResolver,
): Uint8Array<ArrayBuffer> {
  if (payload.format === 'json') return new Uint8Array(new TextEncoder().encode(JSON.stringify(data)));
  return encodeBson(data, (path, value) => payload.numberTypes.get(pathKey(path)) ?? fallback?.(path, value));
}
