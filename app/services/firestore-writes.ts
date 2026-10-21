import type { Firestore, WriteBatch } from 'firebase/firestore';

export async function acknowledged<T>(operation: Promise<T>, timeout = 20_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('The Firestore write was not confirmed. Check your connection and try again.')), timeout);
    })]);
  } finally { clearTimeout(timer); }
}

export function createFirestoreWrites(source: {
  generation: () => number; sdk: () => Pick<typeof import('firebase/firestore'), 'writeBatch'>;
  db: () => Firestore;
}) {
  return async function batches<T>(items: T[], operation: (batch: WriteBatch, item: T) => void) {
    const epoch = source.generation();
    for (let offset = 0; offset < items.length; offset += 400) {
      if (epoch !== source.generation()) throw new Error('The account has been logged out.');
      const batch = source.sdk().writeBatch(source.db());
      items.slice(offset, offset + 400).forEach(item => operation(batch, item));
      await acknowledged(batch.commit());
    }
  };
}
