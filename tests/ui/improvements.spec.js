import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('people phone search, team/zone filters, activities filters, quick status, CSV, territory click and readable audit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();

  const writes = [];
  page.on('request', r => {
    if (r.url().includes('supabase.co') && r.method() !== 'GET') writes.push(r.url());
  });

  // 1) Avatar with real initials instead of hardcoded AD
  await expect(page.locator('.sidebar .avatar.administrator')).toHaveText('AD');

  // 2) Personas: create person with unique phone, verify phone visible & searchable, and team/zone filters
  await page.getByRole('button', { name: 'Personas', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva persona', exact: true }).click();
  await page.getByLabel('Nombre completo').fill('Camila Prueba Tel');
  await page.getByLabel('Teléfono', { exact: true }).fill('311 555 9876');
  await page.getByLabel('Correo electrónico').fill('camila.tel@example.invalid');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Zona').selectOption('Norte');
  await dialog.getByLabel('Equipo').selectOption('Logística');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Guardar registro', exact: true }).click();

  await page.getByLabel('Buscar personas').fill('3115559876');
  await expect(page.getByText('Camila Prueba Tel', { exact: true })).toBeVisible();
  await expect(page.getByText('311 555 9876', { exact: true })).toBeVisible();

  await page.getByLabel('Filtrar personas por equipo').selectOption('Logística');
  await page.getByLabel('Filtrar personas por zona').selectOption('Norte');
  await expect(page.getByText('camila.tel@example.invalid', { exact: true })).toBeVisible();

  // Verify consent history block inside Edit modal and revoke consent
  await page.getByRole('button', { name: 'Editar Camila Prueba Tel', exact: true }).click();
  await expect(page.getByText('Constancia de consentimiento', { exact: true })).toBeVisible();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Revocar consentimiento', exact: true }).click();
  await expect(page.getByText('Revocado', { exact: true })).toBeVisible();

  // Create phone-only person (without email)
  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva persona', exact: true }).click();
  const phoneOnlyDialog = page.getByRole('dialog');
  await phoneOnlyDialog.getByLabel('Nombre completo').fill('Jorge Sin Correo');
  await phoneOnlyDialog.getByLabel('Teléfono', { exact: true }).fill('320 444 1122');
  await phoneOnlyDialog.getByLabel('Zona').selectOption('Centro');
  await phoneOnlyDialog.getByLabel('Equipo').selectOption('Logística');
  await phoneOnlyDialog.getByRole('checkbox').check();
  await phoneOnlyDialog.getByRole('button', { name: 'Guardar registro', exact: true }).click();
  await page.getByLabel('Buscar personas').fill('3204441122');
  await expect(page.getByText('Jorge Sin Correo', { exact: true })).toBeVisible();
  await expect(page.getByText('Sin correo', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();

  // 3) Activities: filters, quick status change, zone + notes, and CSV export with Responsable, Zona & Notas
  await page.getByRole('button', { name: 'Actividades', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva actividad', exact: true }).click();
  const taskDialog = page.getByRole('dialog');
  await taskDialog.getByLabel('Nombre de actividad').fill('Jornada Centro');
  await taskDialog.getByLabel('Zona operativa (opcional)').selectOption('Centro');
  await taskDialog.getByLabel('Notas u observaciones').fill('Llevar planillas físicas');
  await taskDialog.getByRole('button', { name: 'Guardar actividad', exact: true }).click();
  await expect(page.getByText('Llevar planillas físicas', { exact: true })).toBeVisible();

  await page.getByLabel('Filtrar actividades por estado').selectOption('Pendiente');
  await page.getByLabel('Filtrar por prioridad').selectOption('Media');
  await expect(page.getByText('Preparar jornada de registro', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Iniciar Preparar jornada de registro', exact: true }).click();
  await page.getByLabel('Filtrar actividades por estado').selectOption('En progreso');
  await expect(page.getByText('Preparar jornada de registro', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Completar Preparar jornada de registro', exact: true }).click();
  await page.getByLabel('Filtrar actividades por estado').selectOption('Completada');
  await expect(page.getByText('Preparar jornada de registro', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click();
  const file = await downloadPromise;
  expect(file.suggestedFilename()).toBe('nexo-actividades.csv');
  const csv = await readFile(await file.path(), 'utf8');
  expect(csv).toContain('Responsable');
  expect(csv).toContain('Prioridad');
  expect(csv).toContain('Zona');
  expect(csv).toContain('Notas');
  expect(csv).toContain('Llevar planillas físicas');
  expect(csv).toContain('Responsable Ejemplo');

  // 4) Territory: verify open activity count on Centro, quick city selection + map click
  await page.getByRole('button', { name: 'Territorio', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' })).toBeVisible();
  await expect(page.locator('tr', { hasText: 'Centro' }).getByRole('cell', { name: '1', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Zona', exact: true }).selectOption('Centro');
  await page.getByLabel('Ciudad de referencia opcional').selectOption('Medellín');
  await expect(page.getByLabel('Municipio o ciudad')).toHaveValue('Medellín');
  await expect(page.getByLabel('Latitud del área')).toHaveValue('6.2442');

  const mapBox = await page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' }).boundingBox();
  await page.mouse.click(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
  await expect(page.getByText('Punto seleccionado en el mapa.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar zona', exact: true }).click();
  await expect(page.getByText('Zona actualizada', { exact: true })).toBeVisible();

  // 5) Audit: readable record name & Spanish field labels
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.getByText('Camila Prueba Tel', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Preparar jornada de registro', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Estado', { exact: true }).first()).toBeVisible();

  await page.getByLabel('Filtrar por tipo de registro').selectOption('nexo_people');
  await expect(page.getByText('Camila Prueba Tel', { exact: true }).first()).toBeVisible();

  expect(writes).toEqual([]);
});

test('mobile view shows activity status in dashboard and stacks responsive cards without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();

  // Status badge in Resumen -> Próximas actividades should now be visible on mobile
  await expect(page.locator('.activity-line .status').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const go = async name => {
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.getByRole('complementary', { name: 'Menú principal' }).getByRole('button', { name, exact: true }).click();
  };

  await go('Personas');
  await expect(page.locator('table.responsive-table thead')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await go('Actividades');
  await expect(page.locator('table.responsive-table thead')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await go('Historial');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
