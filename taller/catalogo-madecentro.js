/* ─── Cachas Taller · fotos del catálogo de Madecentro para cada color ─────────────────────────
   [producto en madecentro.com/products/…, foto de la textura, foto de ejemplo (ambiente)].
   Las fotos se ven desde el CDN de Madecentro (necesitan internet); sin internet queda la muestra
   pequeña de img/colores.jpg. Tomado de madecentro.com (dic. 2026). */
(function () {
  const CDN = 'https://cdn.shopify.com/s/files/1/0535/0608/0925/files/';
  const M = {
    Ámbar: [
      'tablero-aglomerado-melamina-ambar-rh-marca-pelikano',
      'tablero-melaminico-pelikano-ambar.jpg',
      'tablero-melaminico-pelikano-ambar2.jpg',
    ],
    Artiko: [
      'tablero-aglomerado-melamina-artiko-rh-pelikano',
      'madecentro_maderas_aglomerado_artiko_1_5fafc2d2-0b55-4ef3-963f-6c9e1f1ad368.jpg',
      'madecentro_maderas_aglomerado_artiko2_2_1.jpg',
    ],
    Avellana: [
      'tablero-aglomerado-melamina-avellana-rh-marca-pelikano',
      'tablero-melaminico-pelikano-avellana.jpg',
      'tablero-melaminico-pelikano-avellana2.jpg',
    ],
    Bardolino: [
      'tablero-aglomerado-melamina-bardolino-estandar-pelikano',
      'maderas-tablero-aglomerado-bardolino-textura-madecentro_9f0c0e11-78b2-45d4-ba35-f1efdd9d6002.jpg',
      'maderas-tablero-aglomerado-bardolino-ambiente-madecentro_16fd44b7-2e04-45f8-8d66-5287ecc854c2.jpg',
    ],
    Bellota: [
      'tablero-aglomerado-sincronico-melamina-bellota-pelikano',
      'maderas-aglomerado-standar-bellota-madecentro_4527f071-1eb5-41b6-978d-b021f3851a81.jpg',
      'maderas-aglomerado-standar-bellota-ambiente-madecentro_3f5ac458-1662-4c2e-8be0-a8ec210a10c1.jpg',
    ],
    'Blanco nevado': [
      'fondo-aglomerado-melamina-blanco-nevado-rh-pelikano',
      'madecentro_maderas_aglomerado_blanco-nevado_1_4b75de4e-fabd-483b-86d9-263ff3c216f4.jpg',
      'madecentro_maderas_aglomerado_blanco-nevado2_2_8a23baa7-6f22-423a-a9fa-d08699e6440b.jpg',
    ],
    Burdeos: [
      'tablero-aglomerado-melamina-burdeos-estandar-marca-pelikano',
      'tablero-melaminico-pelikano-burdeos2_c6816b5f-6242-4829-b26f-fc5514a9ff80.jpg',
      'tablero-melaminico-pelikano-burdeos_bf1cfd09-2554-4c28-87d7-1e5d088ea6aa.jpg',
    ],
    Capri: [
      'tablero-aglomerado-melamina-capri-rh-pelikano',
      'maderas-tablero-aglomerado-rh-capri-textura-madecentro_c619b13e-dc00-4dd4-8426-b3836c5e12ec.jpg',
      'maderas-tablero-aglomerado-rh-capri-ambiente-madecentro_3c8c03d4-0ea9-4266-a4b1-4c00bf80562a.jpg',
    ],
    Cartagena: [
      'tablero-aglomerado-melamina-cartagena-rh-marca-pelikano',
      'catagena_af59f788-9d02-4b9a-a53b-41333966f1e5.jpg',
      'tablero-melaminico-pelikano-cartagena.jpg',
    ],
    Ceniza: [
      'tablero-aglomerado-melamina-ceniza-estandar-pelikano',
      'madecentro_maderas_aglomerado_ceniza.jpg',
      'madecentro_maderas_aglomerado_cenizo2_7_65757632-542f-47b6-9e30-31d80c06840b.jpg',
    ],
    Duna: [
      'tablero-aglomerado-melamina-duna-rh-pelikano',
      'maderas-aglomerado-melamina-duna-madecentro_62812d91-159d-410e-95a7-1a53d08064a1.jpg',
      '',
    ],
    'Fresno Europeo': [
      'tablero-aglomerado-melamina-fresno-europeo-rh-pelikano',
      'maderas-tablero-aglomerado-rh-fresno-europeo-textura-madecentro_c192d17d-8e64-4927-af04-73b645e6015a.jpg',
      'maderas-tablero-aglomerado-rh-fresno-europeo-ambiente-madecentro_b9e2291d-d32f-456e-877d-d04e2c813815.jpg',
    ],
    Gales: [
      'tablero-aglomerado-melamina-gales-estandar-pelikano',
      'maderas-tablero-aglomerado-gales-textura-madecentro.jpg',
      'gales-ambiente-pelikano_d6bc2768-4e01-4e2d-92ee-0be6cb674b4c.jpg',
    ],
    Galápagos: [
      'tablero-aglomerado-melamina-galapago-rh-marca-pelikano',
      'tablero-melaminico-galapagos-madecentro.jpg',
      'tablero-melaminico-galapagos-madecentro2.jpg',
    ],
    Inox: [
      'tablero-aglomerado-melamina-inox-rh-marca-pelikano',
      'tablero-melaminico-pelikano-inox-2.jpg',
      'tablero-melaminico-pelikano-inox.jpg',
    ],
    Macadamia: [
      'tablero-aglomerado-sincronico-melamina-macadamia-rh-pelikano',
      'maderas-aglomerado-standar-macadamia-textura-madecentro_9c538cae-f3d3-4ca4-b249-94b49bd68596.jpg',
      'maderas-aglomerado-standar-macadamia-ambiente-madecentro_713cbeb8-aae8-4f80-b5ae-7a25dd12be65.jpg',
    ],
    Mamba: [
      'tablero-aglomerado-melamina-mamba-rh-marca-pelikano',
      'tablero-melaminico-pelikano-mamba-2_bf910ba0-1f1e-4aac-8138-c9c01e48f89f.jpg',
      'tablero-melaminico-pelikano-mamba.jpg',
    ],
    Milán: [
      'tablero-aglomerado-melamina-milan-rh-marca-pelikano',
      'maderas-tablero-aglomerado-milan-textura-madecentro_288d90fb-d973-45c8-bd06-2520ff940c47.jpg',
      'maderas-tablero-aglomerado-milan-ambiente-madecentro_33a8f566-3798-496a-911b-736ff4696283.jpg',
    ],
    Nácar: [
      'tablero-aglomerado-sincronico-melamina-nacar-rh-pelikano',
      'maderas-aglomerado-standar-nacar-textura-madecentro_23177f0b-90a7-4148-b799-6e346cf77b9e.jpg',
      'maderas-aglomerado-standar-nacar-ambiente-madecentro_fad61a24-f484-45ee-bb14-05f6f53642d0.jpg',
    ],
    Niebla: [
      'tablero-aglomerado-melamina-niebla-rh-pelikano',
      'maderas-aglomerado-melamina-niebla-madecentro_795cdc55-1276-4453-b9f2-c0ee3a006084.jpg',
      'maderas-aglomerado-melamina-niebla-ambiente-madecentro_a5370b9b-f815-4401-a4db-846f7fc2c236.jpg',
    ],
    'Nogal Europeo': [
      'tablero-aglomerado-melamina-nogal-europeo-rh-pelikano',
      'maderas-tablero-aglomerado-nogal-europeo-textura-madecentro_cb99af6e-a52f-4a6b-965f-696a96a80c4a.png',
      'maderas-tablero-aglomerado-nogal-ambiente-madecentro_785f3f1e-6dc1-4fa2-99bd-1f3111fe3f4b.jpg',
    ],
    Onix: [
      'tablero-aglomerado-melamina-onix-rh-pelikano',
      'maderas-aglomerado-melamina-onix-madecentro_6834c2fc-a317-4f39-b114-90182641135d.jpg',
      'maderas-aglomerado-melamina-onix-ambiente-madecentro_1ad1a272-32fa-4e2f-acea-2b803c967e8d.jpg',
    ],
    Plomo: [
      'tablero-aglomerado-melamina-plomo-estandar-pelikano',
      'maderas-tablero-aglomerado-plomo-textura-madecentro.jpg',
      'madecentro_maderas_aglomerado_plomo_2_f7992da0-8cd4-4424-827d-047cc2166c8e.jpg',
    ],
    Positano: [
      'tablero-aglomerado-melamina-positano-estandar-marca-pelikano',
      'tablero-melaminico-pelikano-positano_0d4428b3-5f92-44ea-b586-f485bc6199f4.jpg',
      'tablero-melaminico-pelikano-positano2_a6fb3f6f-ad49-4491-ad11-e71f967fe8c2.jpg',
    ],
    'Roble negro': [
      'tablero-aglomerado-melamina-roble-negro-rh-pelikano',
      'CapturadePantalla2022-11-17ala_s_10.39.32a.m._1_5857feb1-6353-42cf-a7c4-2e726521f360.png',
      'Imagen1_48c19bbd-a5e0-4df5-a17c-6ac34eb9004e.png',
    ],
    Rovere: [
      'tablero-aglomerado-melamina-rovere-rh-pelikano',
      'madecentro_maderas_aglomerado_robere_1_f3dcf55b-5785-439d-8834-981fecfc9382.jpg',
      'madecentro_maderas_aglomerado_rovere_2_1_d9bc4250-efc3-4321-938b-649c9803925b.jpg',
    ],
    Taupe: [
      'tablero-aglomerado-melamina-taupe-rh-pelikano',
      'maderas-aglomerado-melamina-taupe-madecentro_59a11c22-8ea5-4c04-a38e-e3835ac14558.jpg',
      'maderas-aglomerado-melamina-taupe-ambiente-madecentro_b87c0036-b499-4dca-8000-4b4161b658e9.jpg',
    ],
    Tívoli: [
      'tablero-aglomerado-melamina-tivoli-rh-pelikano',
      'maderas-tablero-aglomerado-rh-tivoli-textura-madecentro_ed69025a-6d43-4e23-a3e8-34e9017b58ea.jpg',
      'maderas-tablero-aglomerado-rh-tivoli-ambiente-madecentro_7b67d401-656c-46bd-b4dc-57a239e61a1f.jpg',
    ],
    Toquilla: [
      'tablero-aglomerado-melamina-toquilla-estandar-pelikano',
      'maderas-tablero-aglomerado-toquilla-textura-madecentro_137b4923-c5e1-4ba7-811e-836387b75892.jpg',
      'maderas-tablero-aglomerado-toquilla-ambiente-madecentro_30be11b3-c235-4ad8-a47b-d930e42c9cec.jpg',
    ],
    Cannolo: [
      'tablero-aglomerado-melamina-cannolo-rh-kronospan',
      'tablero_melamina_kronospan_color_canolo.jpg',
      'tablero_melamina_kronospan_color_canolo_ambiente.jpg',
    ],
    Cotta: [
      'tablero-aglomerado-melamina-cotta-rh-kronospan',
      'tableromelaminakronospancolorcottamadecentro_1.jpg',
      'tableromelaminakronospancolorcottamadecentro_2.jpg',
    ],
    Gold: [
      'tablero-aglomerado-melamina-gold-rh-kronospan',
      'tablero-melamina-kronospan-color-gold-ackrgkp215-madecentro_2.jpg',
      'tablero-melamina-kronospan-color-gold-ackrgkp215-madecentro_1.jpg',
    ],
    Náutico: [
      'tablero-aglomerado-melamina-nautico-rh',
      'tablero-melamina-color-nautico-madecentro-textura.jpg',
      'tablero-melamina-color-nautico-madecentro-cocina.jpg',
    ],
    Ristretto: [
      'tablero-aglomerado-melamina-ristretto-rh-kronospan',
      'tablero-melamina-kronospan-color-ristretto-ackrrbr215-madecentro_2.jpg',
      'tablero-melamina-kronospan-color-ristretto-ackrrbr215-madecentro_4.jpg',
    ],
    Blanco: [
      'tablero-aglomerado-melamina-blanco-rh-primavera',
      'maderas-tableros-primadera-aglo-rh-blanco-s-2-15x2-44x0-015-agpmrbs215-madecentro_3.jpg',
      'maderas-tableros-primadera-aglo-rh-blanco-s-2-15x2-44x0-015-agpmrbs215-madecentro_1.jpg',
    ],
  };
  const foto = f => (f ? CDN + f + (f.includes('?') ? '&' : '?') + 'width=900' : '');
  /* recortes en img/colores.jpg: 6 × 6, en este orden */
  const MUESTRAS = [
    'Ámbar',
    'Artiko',
    'Avellana',
    'Bardolino',
    'Bellota',
    'Blanco nevado',
    'Burdeos',
    'Capri',
    'Cartagena',
    'Ceniza',
    'Duna',
    'Fresno Europeo',
    'Gales',
    'Galápagos',
    'Inox',
    'Macadamia',
    'Mamba',
    'Milán',
    'Nácar',
    'Niebla',
    'Nogal Europeo',
    'Onix',
    'Plomo',
    'Positano',
    'Roble negro',
    'Rovere',
    'Taupe',
    'Tívoli',
    'Toquilla',
    'Cannolo',
    'Cotta',
    'Gold',
    'Náutico',
    'Ristretto',
    'Blanco',
  ];
  window.CHCatalogo = {
    MUESTRAS,
    de(nombre) {
      const m = M[nombre];
      if (!m) return null;
      return { url: 'https://madecentro.com/products/' + m[0], textura: foto(m[1]), ambiente: foto(m[2]) };
    },
  };
})();
