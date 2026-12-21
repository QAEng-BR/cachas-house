/* Reglas de Firebase: las pruebas usan las reglas reales y la app no debe necesitar cambios en Firebase. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { entorno, abrir, entrar, espera } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

describe('Reglas de Firebase', () => {
  it('las reglas del repo son las mismas que están publicadas (no hay que tocar Firebase)', async () => {
    const actual = createHash('sha256').update(await readFile(new URL('../firebase/database.rules.json', import.meta.url))).digest('hex');
    const publicada = (await readFile(new URL('./support/reglas-publicadas.sha256', import.meta.url), 'utf8')).trim();
    assert.equal(actual, publicada, 'Cambiaron firebase/database.rules.json: habría que publicarlas en la consola de Firebase. '
      + 'Si de verdad se publicaron, actualiza tests/support/reglas-publicadas.sha256.');
  });

  it('el simulador aplica las reglas: lo prohibido falla con PERMISSION_DENIED', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    const intento = (ruta, valor) => page.evaluate(async ([r, v]) => {
      try { await firebase.app('taller').database().ref(r).set(v); return 'ok'; } catch (e) { return e.code; }
    }, [ruta, valor]);
    assert.equal(await intento('taller-costos/KTR-482/valor', 1), 'PERMISSION_DENIED', 'un constructor no toca Costos');
    assert.equal(await intento('users/u-tom/role', 'supervisor'), 'PERMISSION_DENIED', 'nadie se sube de rol');
    assert.equal(await intento('taller/avance/KTR-482/otra', 1), 'PERMISSION_DENIED', 'campos desconocidos no pasan');
    assert.equal(await intento('taller/avance/KTR-482/diasEquipo', 9), 'ok', 'lo permitido sí pasa');
    const lee = ruta => page.evaluate(async r => { try { await firebase.app('taller').database().ref(r).get(); return 'ok'; } catch (e) { return e.code; } }, ruta);
    assert.equal(await lee('cachas-private'), 'PERMISSION_DENIED', 'un constructor no ve los WhatsApp de clientes');
    assert.equal(await lee('team-private'), 'PERMISSION_DENIED', 'nadie del equipo ve los PIN');
    assert.equal(await lee('taller'), 'ok');
    assert.equal(await lee('taller-cotizaciones'), 'PERMISSION_DENIED', 'un constructor no ve las cotizaciones');
    assert.equal(await lee('taller-precios'), 'PERMISSION_DENIED', 'ni la lista de precios');
    assert.equal(await intento('taller-precios', { datos: '{}', actualizado: 1 }), 'PERMISSION_DENIED', 'ni la cambia');
    assert.equal(await intento('taller-cotizaciones/c1', { datos: '{}', cliente: 'X', actualizado: 1 }), 'PERMISSION_DENIED', 'ni las escribe');
    await page.evaluate(() => { window.__mockDB_rechazos.length = 0; });   // estos rechazos eran a propósito
    await ctx.close();
  });
});
