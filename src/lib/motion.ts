// True if the phone is set to show less movement.
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
