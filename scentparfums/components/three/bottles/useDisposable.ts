import { useEffect, useMemo } from 'react';

type Disposable = { dispose: () => void };

/** useMemo + dispose automatique des géométries / matériaux créés. */
export function useDisposable<T extends Record<string, unknown>>(factory: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(factory, deps);
  useEffect(
    () => () => {
      Object.values(value).forEach((v) => {
        if (v && typeof (v as Disposable).dispose === 'function' && !(v as { isTexture?: boolean }).isTexture) {
          (v as Disposable).dispose();
        }
      });
    },
    [value],
  );
  return value;
}
