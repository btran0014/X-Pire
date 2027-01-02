/**
 * A random version 4 UUID, for ids that only have to be unique, not secret: the phone has no
 * crypto.randomUUID without another native library.
 */
export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n % 4) + 8).toString(16);
  });
}
