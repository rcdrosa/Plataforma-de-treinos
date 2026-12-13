"use client";

import { useRef, type ReactNode } from "react";

// Menu "⋯" do Grimório para ações secundárias. Usa <details>/<summary> (acessível por teclado);
// fecha com Esc (devolvendo o foco ao botão) e ao escolher uma opção.
export function MoreMenu({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = (focus = false) => { ref.current?.removeAttribute("open"); if (focus) ref.current?.querySelector("summary")?.focus(); };
  return (
    <details
      ref={ref}
      className={`gr-more ${className}`}
      onKeyDown={event => { if (event.key === "Escape" && ref.current?.open) { event.preventDefault(); event.stopPropagation(); close(true); } }}
      onClick={event => { if ((event.target as HTMLElement).closest(".gr-more-menu button")) close(false); }}
    >
      <summary aria-label={label} title={label}><span aria-hidden="true">⋯</span></summary>
      <div className="gr-more-menu">{children}</div>
    </details>
  );
}
