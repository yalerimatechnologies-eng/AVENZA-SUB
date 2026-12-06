/** Every sign-in, sign-up, save and payment keeps the logo loader on screen for exactly this long. */
export const LOADER_MS = 8000;

/**
 * Runs the real task straight away, then keeps the loader up until LOADER_MS has passed in total.
 * Failures (a thrown error, or a result with an `error`) are shown immediately, never delayed.
 */
export async function holdFor<T>(task: () => Promise<T>, ms: number = LOADER_MS): Promise<T> {
  const start = Date.now();
  const result = await task();
  const failed = result && typeof result === 'object' && 'error' in result && Boolean((result as { error: unknown }).error);
  const left = ms - (Date.now() - start);
  if (!failed && left > 0) await new Promise<void>((resolve) => setTimeout(resolve, left));
  return result;
}
