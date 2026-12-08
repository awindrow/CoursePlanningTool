
import { TextDecoder, TextEncoder } from "util";
import { ReadableStream, TransformStream } from "stream/web";

Object.defineProperties(globalThis, {
  TextDecoder: {
    value: TextDecoder,
    configurable: true,
  },
  TextEncoder: {
    value: TextEncoder,
    configurable: true,
  },
  ReadableStream: {
    value: ReadableStream,
    configurable: true,
  },
  TransformStream: {
    value: TransformStream,
    configurable: true,
  },
});

