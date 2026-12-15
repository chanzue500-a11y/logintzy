export const AUTH_TRANSITION_DELAY_MS = 3000;

export const waitForMinimumAuthTransition = async (startedAt: number) => {
  const remaining = AUTH_TRANSITION_DELAY_MS - (Date.now() - startedAt);
  if (remaining > 0) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, remaining));
  }
};
