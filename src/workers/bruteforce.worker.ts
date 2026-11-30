import { makeStage1Target, searchRange, Stage1Scanner } from '../lib/bruteforce.ts';
import type { FromWorker, ToWorker } from './protocol.ts';

const send = (message: FromWorker) => postMessage(message);

let file: Uint8Array | undefined;
let scanner: Stage1Scanner | undefined;

addEventListener('message', async (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    if (message.type === 'init') {
      file = message.file;
      scanner = new Stage1Scanner(makeStage1Target(file));
      return;
    }
    if (!file || !scanner) throw new Error('Worker received work before initialisation.');
    if (!crypto.subtle) throw new Error('Web Crypto is unavailable. Open this page over HTTPS (or on localhost).');
    const accountId = await searchRange(scanner, file, message.start, message.end);
    send(accountId >= 0 ? { type: 'found', accountId } : { type: 'chunk-done', start: message.start, end: message.end });
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
});
