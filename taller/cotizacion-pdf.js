/* Base de los PDF de Cachas Taller: jsPDF con la letra de la empresa (vendor/, se cargan solo al generar) y los frentes para dibujar.
   Lo usan la cotización (propuestas/pdf-cotizacion.js) y los planos (planos/pdf.js).
   CHPdf.documento(opciones) → jsPDF · CHPdf.planos(escena) → frentes · CHPdf.limpio(texto) · CHPdf.imagen(src) · CHPdf.generar lo pone propuestas/ */
(function () {
  const cargados = {};
  const script = src =>
    cargados[src] ||
    (cargados[src] = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => {
        delete cargados[src];
        no(new Error('No se pudo cargar ' + src));
      };
      document.head.appendChild(s);
    }));
  const imagen = src =>
    new Promise(ok => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ok(null);
      i.src = src;
    });

  function planos(esc) {
    return esc.marcos
      .map((p, i) => ({
        n: i + 1,
        l: p.l,
        h: esc.techo,
        mods: p.mods,
        extras: p.extras.filter(x => x.mat !== 'oscuro' && x.k !== 'led'),
        bloques: p.bloques.filter(b => /^(nevera|ventana|puerta|columna)$/.test(b.t)),
        correderas: p.correderas,
      }))
      .filter(p => p.mods.length);
  }

  /* documento con la letra de la empresa (lo usan la cotización y los planos del taller) */
  async function documento(o = {}) {
    await Promise.all([script('vendor/jspdf.umd.min.js'), script('vendor/poppins.js')]);
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true, ...o });
    for (const [k, est] of [
      ['r', 'normal'],
      ['b', 'bold'],
      ['i', 'italic'],
    ]) {
      d.addFileToVFS(`Poppins-${k}.ttf`, window.CHPoppins[k]);
      d.addFont(`Poppins-${k}.ttf`, 'Poppins', est);
    }
    return d;
  }
  const limpio = t =>
    String(t == null ? '' : t)
      .normalize('NFC')
      .replace(/[^\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018-\u201D\u2022\u2026\u20AC\n]/g, ''); // letras que trae la fuente recortada
  window.CHPdf = { planos, documento, limpio, imagen };
})();
