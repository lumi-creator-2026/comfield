/** Grain de film (≈ 3,5 %) et vignettage léger pour un rendu cinéma. */
export function Grain() {
  return (
    <>
      <div aria-hidden className="vignette pointer-events-none fixed inset-0 z-[60]" />
      <div aria-hidden className="grain pointer-events-none fixed inset-[-50%] z-[61] h-[200%] w-[200%]" />
    </>
  );
}
