type Barrier = {
  ready: Promise<void>;
  release: () => void;
  entered: () => void;
  wait: Promise<void>;
};

const barriers = new Map<string, Barrier>();

export function testBarriersEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.EVENTRA_ENABLE_TEST_HOOKS === "1"
  );
}

export async function waitAtRegistrationTestBarrier(token: string | null) {
  if (!token || !testBarriersEnabled() || !/^[a-f0-9-]{36}$/i.test(token))
    return;
  let enter!: () => void;
  let release!: () => void;
  const ready = new Promise<void>((resolve) => (enter = resolve));
  const wait = new Promise<void>((resolve) => (release = resolve));
  barriers.set(token, { ready, wait, entered: enter, release });
  enter();
  await wait;
  barriers.delete(token);
}

export async function waitForRegistrationTestBarrier(token: string) {
  if (!testBarriersEnabled() || !/^[a-f0-9-]{36}$/i.test(token)) return false;
  const startedAt = Date.now();
  while (Date.now() - startedAt < 3000) {
    const barrier = barriers.get(token);
    if (barrier) return true;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return false;
}

export function releaseRegistrationTestBarrier(token: string) {
  const barrier = barriers.get(token);
  if (!barrier || !testBarriersEnabled()) return false;
  barrier.release();
  return true;
}
