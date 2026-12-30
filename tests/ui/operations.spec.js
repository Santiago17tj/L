import { test, expect } from '@playwright/test';

test('demo teams, users, assignments, import, audit and territory work without backend writes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();
  const writes = [];
  page.on('request', r => {
    if (r.url().includes('supabase.co') && r.method() !== 'GET') writes.push(r.url());
  });

  await page.getByRole('button', { name: 'Equipos', exact: true }).click();
  await page.getByLabel('Nombre del equipo').fill('Equipo de prueba');
  await page.getByLabel('Descripción', { exact: true }).fill('Equipo temporal de demostración');
  await page.getByRole('button', { name: 'Guardar equipo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Equipo de prueba', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Usuarios', exact: true }).click();
  await page.getByLabel('Nombre visible').fill('Responsable Nuevo');
  await page.getByLabel('Correo de acceso').fill('nuevo@example.invalid');
  await page.getByLabel('Equipo de prueba', { exact: true }).check();
  await page.getByRole('button', { name: 'Guardar usuario' }).click();
  await expect(page.getByRole('button', { name: 'Editar Responsable Nuevo' })).toBeVisible();

  await page.getByRole('button', { name: 'Actividades', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva actividad', exact: true }).click();
  await page.getByLabel('Nombre de actividad').fill('Nueva tarea operativa');
  await page.getByLabel('Equipo responsable').selectOption('Equipo de prueba');
  await page.getByRole('combobox', { name: 'Responsable', exact: true }).selectOption({ label: 'Responsable Nuevo' });
  await page.getByRole('combobox', { name: 'Prioridad', exact: true }).selectOption('Urgente');
  await page.getByRole('button', { name: 'Guardar actividad' }).click();
  await expect(page.getByText('Responsable Nuevo · Urgente', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Personas', exact: true }).click();
  await page.getByRole('button', { name: 'Importar CSV / Excel' }).click();
  await page.getByLabel('Archivo de personas').setInputFiles({
    name: 'personas.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Nombre;Teléfono;Correo;Edad;Comuna;Barrio;Equipo;Confirmación;Consentimiento;Fecha consentimiento;Finalidad\n' +
        'Contacto Importado;3000000000;importado@example.invalid;29;Comuna 1;Arenal;Equipo de prueba;Sí;Sí;2026-11-01;Coordinación autorizada'
    ),
  });
  await expect(page.getByText('Lista para importar', { exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Revisé el archivo y conservo soporte del consentimiento de estos contactos.' }).check();
  await page.getByRole('button', { name: 'Importar 1 personas' }).click();
  await page.getByLabel('Buscar personas').fill('Contacto Importado');
  await expect(page.getByText('importado@example.invalid', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'nexo_people', exact: true })).toHaveCount(0);
  await expect(page.getByText('Administrador de simulación', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Territorio', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' })).toBeVisible();
  await expect(page.locator('.leaflet-interactive')).toHaveCount(7);
  await page.screenshot({ path: 'test-results/territory-desktop.png', fullPage: true });
  expect(writes).toEqual([]);
});

test('mobile Excel preview, team editing and area configuration', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();
  async function go(name) {
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.getByRole('complementary').getByRole('button', { name, exact: true }).click();
  }

  // Create Centro zone so existing tests/fixtures/personas.xlsx fixture passes validation
  await go('Territorio');
  await expect(page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Zona', exact: true }).selectOption('__new');
  await page.getByLabel('Nombre de la nueva zona').fill('Centro');
  await page.getByLabel('Municipio o ciudad').fill('Barrancabermeja · simulación');
  await page.getByLabel('Latitud del área').fill('7.065');
  await page.getByLabel('Longitud del área').fill('-73.855');
  await page.getByRole('button', { name: 'Guardar zona' }).click();
  await expect(page.locator('.leaflet-interactive')).toHaveCount(8);

  await go('Personas');
  await page.getByRole('button', { name: 'Importar CSV / Excel' }).click();
  await page.getByLabel('Archivo de personas').setInputFiles('tests/fixtures/personas.xlsx');
  await expect(page.getByText('Lista para importar', { exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Revisé el archivo y conservo soporte del consentimiento de estos contactos.' }).check();
  await page.getByRole('button', { name: 'Importar 1 personas' }).click();
  await page.getByLabel('Buscar personas').fill('Excel Importado');
  await expect(page.getByText('excel@example.invalid', { exact: true })).toBeVisible();

  await go('Territorio');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/territory-mobile.png', fullPage: true });
});
