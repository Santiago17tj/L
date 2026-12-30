import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const PORT = 5189;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const PUBLIC_DIR = path.resolve('public/manual');
const ARTIFACT_DIR = 'C:\\Users\\Isabel\\.gemini\\antigravity\\brain\\3b1ce782-c5a5-47fd-9f8f-489b5dfe9d0d';

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for Vite dev server
    }
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for Vite dev server at ${url}`);
}

async function saveShot(page, filename) {
  const destPublic = path.join(PUBLIC_DIR, filename);
  const destArtifact = path.join(ARTIFACT_DIR, filename);
  await page.screenshot({ path: destPublic, fullPage: false });
  await fs.copyFile(destPublic, destArtifact);
  const stat = await fs.stat(destPublic);
  console.log(`Captured ${filename} (${Math.round(stat.size / 1024)} KB)`);
}

async function main() {
  await fs.mkdir(PUBLIC_DIR, { recursive: true });
  await fs.mkdir(ARTIFACT_DIR, { recursive: true });

  const server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    shell: process.platform === 'win32',
    stdio: 'ignore',
  });

  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 920 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);

    // 1. Portada
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Ver guía interactiva de uso' }).waitFor({ state: 'visible' });
    await page.waitForTimeout(400);
    await saveShot(page, '01-portada.png');

    // Entrar a simulación con datos ficticios
    await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
    await page.getByRole('heading', { name: 'Resumen', exact: true }).waitFor({ state: 'visible' });
    await page.locator('.recharts-surface').first().waitFor({ state: 'visible' });
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForTimeout(700);
    await saveShot(page, '02-resumen.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 3. Equipos
    await page.getByRole('button', { name: 'Equipos', exact: true }).click();
    await page.getByRole('heading', { name: 'Equipos de trabajo', exact: true }).waitFor({ state: 'visible' });
    await page.getByLabel('Nombre del equipo').fill('Territorio Norte');
    await page.getByLabel('Descripción', { exact: true }).fill('Coordinación de barrios del sector norte');
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForTimeout(300);
    await saveShot(page, '03-equipos.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 4. Territorio (mapa con popup abierto)
    await page.getByRole('button', { name: 'Territorio', exact: true }).click();
    await page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' }).waitFor({ state: 'visible' });
    await page.locator('.leaflet-interactive').first().waitFor({ state: 'visible' });
    await page.evaluate(() => window.scrollTo(0, 150));
    await page.waitForTimeout(1800);
    await page.locator('.leaflet-interactive').first().click({ force: true });
    await page.waitForTimeout(500);
    await saveShot(page, '04-territorio.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 5. Usuarios
    await page.getByRole('button', { name: 'Usuarios', exact: true }).click();
    await page.getByRole('heading', { name: 'Usuarios y permisos', exact: true }).waitFor({ state: 'visible' });
    await page.getByLabel('Nombre visible').fill('Laura Gómez (Coordinadora)');
    await page.getByLabel('Correo de acceso').fill('laura.gomez@campana.co');
    await page.locator('form.operation-form select').first().selectOption('coordinator');
    const firstTeamCheck = page.locator('fieldset input[type="checkbox"]').first();
    if (await firstTeamCheck.count()) await firstTeamCheck.check();
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForTimeout(300);
    await saveShot(page, '05-usuarios.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 6. Personas + vista previa de importación CSV/Excel
    await page.getByRole('button', { name: 'Personas', exact: true }).click();
    await page.getByRole('button', { name: 'Importar CSV / Excel', exact: true }).click();
    await page.getByLabel('Archivo de personas').setInputFiles({
      name: 'contactos-ejemplo.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'Nombre;Teléfono;Correo;Edad;Comuna;Barrio;Equipo;Estado;Confirmación;Consentimiento;Fecha consentimiento;Finalidad\n' +
          'Camila Ríos;311 555 9876;camila@ejemplo.co;26;Comuna 1;Arenal;Logística;Activo;Sí;Sí;2026-11-10;Coordinación territorial\n' +
          'Jorge Méndez;320 444 1122;;34;Comuna 2;Pueblo Nuevo;Logística;Activo;Tal vez;Sí;2026-11-12;Invitación a jornadas'
      ),
    });
    await page.getByText('Lista para importar', { exact: true }).first().waitFor({ state: 'visible' });
    await page.evaluate(() => window.scrollTo(0, 290));
    await page.waitForTimeout(300);
    await saveShot(page, '06-personas.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 7. Actividades
    await page.getByRole('button', { name: 'Actividades', exact: true }).click();
    await page.getByRole('button', { name: 'Nueva actividad', exact: true }).click();
    const taskDialog = page.getByRole('dialog');
    await taskDialog.getByLabel('Categoría (opcional)').fill('Reunión vecinal');
    await taskDialog.getByLabel('Nombre de actividad').fill('Jornada informativa Comuna 1');
    await taskDialog.getByLabel('Comuna / Zona (opcional)').selectOption('Comuna 1');
    await taskDialog.getByRole('combobox', { name: 'Prioridad', exact: true }).selectOption('Urgente');
    await taskDialog.getByLabel('Notas u observaciones').fill('Confirmar logística y planillas de asistencia');
    await taskDialog.getByRole('button', { name: 'Guardar actividad', exact: true }).click();
    await page.getByText('Jornada informativa Comuna 1', { exact: true }).first().waitFor({ state: 'visible' });
    await page.locator('.toast').waitFor({ state: 'hidden', timeout: 7000 }).catch(() => {});
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForTimeout(300);
    await saveShot(page, '07-actividades.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 8. Reportes
    await page.getByRole('button', { name: 'Reportes', exact: true }).click();
    await page.getByRole('heading', { name: 'Compartir resumen', exact: true }).waitFor({ state: 'visible' });
    await page.locator('.recharts-surface').first().waitFor({ state: 'visible' });
    await page.evaluate(() => window.scrollTo(0, 760));
    await page.waitForTimeout(600);
    await saveShot(page, '08-reportes.png');
    await page.evaluate(() => window.scrollTo(0, 0));

    // 9. Móvil: menú abierto sobre Resumen
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
    await page.getByRole('complementary', { name: 'Menú principal' }).getByRole('button', { name: 'Resumen', exact: true }).click();
    await page.getByRole('heading', { name: 'Resumen', exact: true }).waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
    await page.waitForTimeout(450);
    await saveShot(page, '09-movil-menu.png');

    // 10. Móvil: tarjetas apiladas en Personas (sin panel de importación abierto)
    await page.getByRole('complementary', { name: 'Menú principal' }).getByRole('button', { name: 'Personas', exact: true }).click();
    await page.getByRole('heading', { name: 'Personas', exact: true }).waitFor({ state: 'visible' });
    const importBtn = page.getByRole('button', { name: 'Importar CSV / Excel', exact: true });
    if (await page.getByText('Descargar plantilla CSV', { exact: true }).isVisible().catch(() => false)) {
      await importBtn.click();
    }
    await page.evaluate(() => window.scrollTo(0, 310));
    await page.waitForTimeout(400);
    await saveShot(page, '10-movil-tarjetas.png');
  } finally {
    if (browser) await browser.close();
    if (process.platform === 'win32' && server.pid) {
      spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      server.kill('SIGTERM');
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
