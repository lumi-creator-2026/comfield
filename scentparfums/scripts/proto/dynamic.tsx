// Remplace next/dynamic dans le prototype autonome (rendu client uniquement).
import { Suspense, lazy, type ComponentType } from 'react';

export default function dynamic<P extends object>(loader: () => Promise<{ default: ComponentType<P> } | ComponentType<P>>) {
  const L = lazy(async () => {
    const m = await loader();
    return { default: ('default' in (m as object) ? (m as { default: ComponentType<P> }).default : m) as ComponentType<P> };
  });
  return function Dynamic(props: P) {
    return (
      <Suspense fallback={null}>
        <L {...props} />
      </Suspense>
    );
  };
}
