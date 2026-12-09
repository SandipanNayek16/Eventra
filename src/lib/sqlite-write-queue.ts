type QueueTail = Promise<void>;

const queues = new Map<string, QueueTail>();

/**
 * SQLite permits one writer at a time. Coalesce writes in a single Node process
 * so concurrent requests wait for the writer instead of each opening a write
 * transaction and exhausting Prisma's busy timeout. Database constraints and
 * conditional updates remain the source of truth across processes.
 */
export async function withSqliteWriteQueue<T>(
  key: string,
  operation: () => Promise<T>,
): Promise<T> {
  if (!process.env.DATABASE_URL?.startsWith("file:")) return operation();

  const previous = queues.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => gate);
  queues.set(key, tail);

  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (queues.get(key) === tail) queues.delete(key);
  }
}
