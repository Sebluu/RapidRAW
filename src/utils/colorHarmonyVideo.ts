let subscriptionSequence = 0;

export function refreshColorHarmonyVideo(frame: {
  playing: boolean;
  program: boolean;
  programFrame(): Promise<unknown> | void;
  clipFrame(): Promise<unknown> | void;
}) {
  if (frame.playing) return;
  return frame.program ? frame.programFrame() : frame.clipFrame();
}

type Transport = {
  subscribe(id: string): Promise<unknown>;
  unsubscribe(id: string): Promise<unknown>;
  refresh(): Promise<unknown> | void;
  onError(error: unknown): void;
};

export function connectColorHarmonyVideo(transport: Transport) {
  const id = `harmony-${Date.now().toString(36)}-${++subscriptionSequence}`;
  let closed = false;
  const registered = transport.subscribe(id);
  void registered
    .then(() => {
      if (!closed) return transport.refresh();
    })
    .catch((error) => {
      if (!closed) transport.onError(error);
    });
  return () => {
    closed = true;
    void registered.then(() => transport.unsubscribe(id)).catch(transport.onError);
  };
}
