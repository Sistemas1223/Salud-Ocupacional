'use client';

// Abre la ventana de impresión (ahí se elige «Guardar como PDF»)
export default function BotonImprimir() {
  return <button type="button" className="btn-gel btn-gel-primary btn-sm" onClick={() => window.print()}>Imprimir / Guardar PDF</button>;
}
