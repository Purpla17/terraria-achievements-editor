/**
 * Minimal BSON codec covering the types Json.NET's BsonWriter emits for
 * Terraria's achievement data. Numeric wire types are recorded on decode so that
 * re-encoding an unedited document reproduces it byte for byte.
 */
export type BsonNumberType = 'double' | 'int32' | 'int64';
export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export interface JsonObject {
  [key: string]: JsonValue;
}

export type NumberTypeResolver = (path: readonly string[], value: number) => BsonNumberType | undefined;

export interface DecodedBson {
  value: JsonObject;
  /** Keyed by `pathKey(path)`. */
  numberTypes: Map<string, BsonNumberType>;
}

const TYPE_DOUBLE = 0x01;
const TYPE_STRING = 0x02;
const TYPE_DOCUMENT = 0x03;
const TYPE_ARRAY = 0x04;
const TYPE_BOOLEAN = 0x08;
const TYPE_NULL = 0x0a;
const TYPE_INT32 = 0x10;
const TYPE_INT64 = 0x12;
const MAX_DEPTH = 32;

export const pathKey = (path: readonly string[]): string => path.join('\u0000');

const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
const utf8Encoder = new TextEncoder();

export function decodeBson(bytes: Uint8Array): DecodedBson {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const numberTypes = new Map<string, BsonNumberType>();
  const path: string[] = [];

  const fail = (why: string): never => {
    throw new Error(`Invalid BSON: ${why}`);
  };

  function readDocument(start: number, limit: number, isArray: boolean): { value: JsonValue; end: number } {
    if (path.length > MAX_DEPTH) fail('nested too deeply');
    if (start + 5 > limit) fail('truncated document');
    const size = view.getInt32(start, true);
    const end = start + size;
    if (size < 5 || end > limit || bytes[end - 1] !== 0) fail('bad document length');

    const object: JsonObject = {};
    const array: JsonValue[] = [];
    let offset = start + 4;
    const need = (count: number) => {
      if (offset + count > end - 1) fail('truncated element');
    };

    while (offset < end - 1) {
      const type = bytes[offset++];
      const nameEnd = bytes.indexOf(0, offset);
      if (nameEnd < 0 || nameEnd >= end - 1) fail('unterminated name');
      const name = utf8Decoder.decode(bytes.subarray(offset, nameEnd));
      offset = nameEnd + 1;
      path.push(name);

      let value: JsonValue = null;
      switch (type) {
        case TYPE_DOUBLE:
          need(8);
          value = view.getFloat64(offset, true);
          numberTypes.set(pathKey(path), 'double');
          offset += 8;
          break;
        case TYPE_INT32:
          need(4);
          value = view.getInt32(offset, true);
          numberTypes.set(pathKey(path), 'int32');
          offset += 4;
          break;
        case TYPE_INT64: {
          need(8);
          const big = view.getBigInt64(offset, true);
          value = Number(big);
          if (!Number.isSafeInteger(value)) fail('int64 out of safe range');
          numberTypes.set(pathKey(path), 'int64');
          offset += 8;
          break;
        }
        case TYPE_BOOLEAN:
          need(1);
          if (bytes[offset] > 1) fail('bad boolean');
          value = bytes[offset] === 1;
          offset += 1;
          break;
        case TYPE_NULL:
          break;
        case TYPE_STRING: {
          need(4);
          const length = view.getInt32(offset, true);
          offset += 4;
          if (length < 1) fail('bad string length');
          need(length);
          if (bytes[offset + length - 1] !== 0) fail('unterminated string');
          value = utf8Decoder.decode(bytes.subarray(offset, offset + length - 1));
          offset += length;
          break;
        }
        case TYPE_DOCUMENT:
        case TYPE_ARRAY: {
          const child = readDocument(offset, end - 1, type === TYPE_ARRAY);
          value = child.value;
          offset = child.end;
          break;
        }
        default:
          fail(`unsupported element type 0x${type.toString(16)}`);
      }

      if (isArray) {
        array.push(value);
      } else {
        if (Object.hasOwn(object, name)) fail('duplicate key');
        // defineProperty so a hostile "__proto__" key stays an ordinary property.
        Object.defineProperty(object, name, { value, enumerable: true, writable: true, configurable: true });
      }
      path.pop();
    }
    return { value: isArray ? array : object, end };
  }

  const root = readDocument(0, bytes.byteLength, false);
  if (root.end !== bytes.byteLength) fail('trailing bytes after document');
  return { value: root.value as JsonObject, numberTypes };
}

const isInt32 = (n: number) => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff && !Object.is(n, -0);

export function encodeBson(root: JsonObject, resolveNumberType?: NumberTypeResolver): Uint8Array<ArrayBuffer> {
  const path: string[] = [];

  function encodeDocument(entries: [string, JsonValue][]): Uint8Array {
    const parts: Uint8Array[] = [];
    for (const [name, value] of entries) {
      if (name.includes('\0')) throw new Error('BSON keys cannot contain NUL.');
      path.push(name);
      const { type, body } = encodeValue(value);
      const nameBytes = utf8Encoder.encode(name);
      const element = new Uint8Array(2 + nameBytes.length + body.length);
      element[0] = type;
      element.set(nameBytes, 1);
      element.set(body, 2 + nameBytes.length);
      parts.push(element);
      path.pop();
    }
    const size = parts.reduce((total, part) => total + part.length, 5);
    const out = new Uint8Array(size);
    new DataView(out.buffer).setInt32(0, size, true);
    let offset = 4;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }

  function fixed(length: number, write: (view: DataView) => void): Uint8Array {
    const body = new Uint8Array(length);
    write(new DataView(body.buffer));
    return body;
  }

  function encodeNumber(value: number): { type: number; body: Uint8Array } {
    let kind = resolveNumberType?.(path, value) ?? (isInt32(value) ? 'int32' : 'double');
    if (kind === 'int32' && !isInt32(value)) kind = 'double';
    if (kind === 'int64' && !Number.isSafeInteger(value)) kind = 'double';
    if (kind === 'int32') return { type: TYPE_INT32, body: fixed(4, (v) => v.setInt32(0, value, true)) };
    if (kind === 'int64') return { type: TYPE_INT64, body: fixed(8, (v) => v.setBigInt64(0, BigInt(value), true)) };
    return { type: TYPE_DOUBLE, body: fixed(8, (v) => v.setFloat64(0, value, true)) };
  }

  function encodeValue(value: JsonValue): { type: number; body: Uint8Array } {
    if (value === null) return { type: TYPE_NULL, body: new Uint8Array(0) };
    if (typeof value === 'boolean') return { type: TYPE_BOOLEAN, body: Uint8Array.of(value ? 1 : 0) };
    if (typeof value === 'number') return encodeNumber(value);
    if (typeof value === 'string') {
      const text = utf8Encoder.encode(value);
      const body = new Uint8Array(5 + text.length);
      new DataView(body.buffer).setInt32(0, text.length + 1, true);
      body.set(text, 4);
      return { type: TYPE_STRING, body };
    }
    if (Array.isArray(value)) {
      return { type: TYPE_ARRAY, body: encodeDocument(value.map((item, i) => [String(i), item])) };
    }
    return { type: TYPE_DOCUMENT, body: encodeDocument(Object.entries(value)) };
  }

  return new Uint8Array(encodeDocument(Object.entries(root)));
}
