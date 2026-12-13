/** Keyboard-first skip control. Visible only on focus. */
export function SkipToContent() {
  return (
    <a
      href="#contenido"
      className="absolute left-4 top-4 z-[200] -translate-y-[calc(100%+2rem)] rounded-lg bg-gt-yellow px-4 py-2 text-sm font-bold text-gt-bg outline-none transition-transform focus:translate-y-0 focus-visible:ring-2 focus-visible:ring-gt-bg"
    >
      Ir al contenido
    </a>
  );
}
