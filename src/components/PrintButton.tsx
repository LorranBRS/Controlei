"use client";

/** "Salvar como PDF" usa a impressao nativa do navegador (sem dependencia extra). */
export default function PrintButton() {
  return (
    <button className="btn-ghost border border-slate-200" onClick={() => window.print()}>
      Imprimir / Salvar PDF
    </button>
  );
}
