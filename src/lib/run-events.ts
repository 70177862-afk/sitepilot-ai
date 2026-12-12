import { EventEmitter } from "node:events";

const globalForRunEvents = globalThis as unknown as {
  sitePilotRunEvents?: EventEmitter;
};

function getEmitter(): EventEmitter {
  if (!globalForRunEvents.sitePilotRunEvents) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForRunEvents.sitePilotRunEvents = emitter;
  }
  return globalForRunEvents.sitePilotRunEvents;
}

export function notifyRunUpdated(runId: string): void {
  getEmitter().emit(`run:${runId}`);
}

export function subscribeToRun(runId: string, listener: () => void): () => void {
  const emitter = getEmitter();
  const channel = `run:${runId}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}
