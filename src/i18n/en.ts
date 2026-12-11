// English messages: the reference locale. Its shape is the Messages type, so the other
// locales must provide exactly the same keys and parameters.
export const en = {
  started: 'Marker Time started',
  startFailed: (error: string) => `Marker Time failed to start: ${error}`,
};

export type Messages = typeof en;
