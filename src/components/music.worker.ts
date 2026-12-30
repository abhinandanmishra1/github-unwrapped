// Composes off the main thread, so that the page stays smooth.
import { compose, encodeWav } from '../music/compose';
import type { MusicPlan } from '../music/plan';

const scope = self as unknown as { onmessage: (event: MessageEvent<MusicPlan>) => void; postMessage: (message: ArrayBuffer, transfer: Transferable[]) => void };

scope.onmessage = ({ data }) => {
  const { buffer } = encodeWav(compose(data));
  scope.postMessage(buffer, [buffer]);
};
