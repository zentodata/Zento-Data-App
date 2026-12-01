// Vista previa del PDF dentro de la app (sin descargar). Renderiza cada página en un canvas con pdf.js,
// que se carga solo al abrir la vista previa. Funciona igual en celular y en PC.
import { useEffect, useRef, useState } from "react";

export function VistaPreviaPdf({ getBytes }: { getBytes: () => ArrayBuffer }) {
  const caja = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        const doc = await pdfjs.getDocument({ data: new Uint8Array(getBytes()) }).promise;
        const host = caja.current; if (!host || !vivo) return;
        host.innerHTML = "";
        const ancho = Math.max(280, host.clientWidth);
        const dpr = Math.min(2.5, window.devicePixelRatio || 1);
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: (ancho * dpr) / base.width });
          const c = document.createElement("canvas");
          c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          c.style.cssText = "width:100%;height:auto;background:#fff;border-radius:6px;box-shadow:0 2px 12px rgba(0,0,0,.45);margin-bottom:12px;display:block";
          host.appendChild(c);
          await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          if (!vivo) return;
        }
        setEstado("listo");
      } catch { if (vivo) setEstado("error"); }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      {estado === "cargando" && <div className="text-center text-sm text-[#8090a8] py-6">Preparando vista previa…</div>}
      {estado === "error" && <div className="text-center text-sm text-red-300 py-6">No se pudo mostrar la vista previa. Usa «Descargar PDF».</div>}
      <div ref={caja} className="max-h-[70vh] overflow-y-auto" />
    </div>
  );
}
