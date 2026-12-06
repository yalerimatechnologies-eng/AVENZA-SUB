/** Every sign-in, sign-up, save and payment keeps the logo loader on screen for this long. */
export const LOADER_MS = 10000;
/** Set to true if you also want failed attempts (for example a wrong password) to wait the full time. */
export const HOLD_ERRORS = false;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs the real task straight away, then keeps the loader up until LOADER_MS has passed in total.
 * Failures are shown immediately unless HOLD_ERRORS is true.
 */
export async function holdFor<T>(task: () => Promise<T>, ms: number = LOADER_MS): Promise<T> {
  const start = Date.now();
  const rest = () => Math.max(0, ms - (Date.now() - start));
  let result: T;
  try {
    result = await task();
  } catch (error) {
    if (HOLD_ERRORS) await pause(rest());
    throw error;
  }
  const failed = Boolean(result && typeof result === 'object' && 'error' in result && (result as { error: unknown }).error);
  if (!failed || HOLD_ERRORS) await pause(rest());
  return result;
}
