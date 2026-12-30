import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('comunas, barrio, age, participation, free category, bitacora, verification, age pie chart, territory click and audit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();

  const writes = [];
  page.on('request', r => {
    if (r.url().includes('supabase.co') && r.method() !== 'GET') writes.push(r.url());
  });

  // 1) Avatar with real initials
  await expect(page.locator('.sidebar .avatar.administrator')).toHaveText('AD');

  // 2) Personas: create person with phone, edad, comuna, barrio, participación 'Tal vez'
  await page.getByRole('button', { name: 'Personas', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva persona', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre completo').fill('Camila Prueba Tel');
  await dialog.getByLabel('Teléfono', { exact: true }).fill('311 555 9876');
  await dialog.getByLabel('Correo electrónico').fill('camila.tel@example.invalid');
  await dialog.getByLabel('Edad', { exact: true }).fill('24');
  await expect(dialog.getByText('Grupo: Jóvenes (18–28)', { exact: true })).toBeVisible();
  await dialog.getByLabel('Comuna / Zona', { exact: true }).selectOption('Comuna 1');
  await dialog.getByLabel('Barrio / Vereda').fill('Arenal');
  await dialog.getByRole('combobox', { name: 'Equipo', exact: true }).selectOption('Logística');
  await dialog.getByLabel('Confirmación de participación').selectOption('Tal vez');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Guardar registro', exact: true }).click();

  await page.getByLabel('Buscar personas').fill('3115559876');
  await expect(page.getByText('Camila Prueba Tel', { exact: true })).toBeVisible();
  await expect(page.getByText('311 555 9876', { exact: true })).toBeVisible();
  await expect(page.getByText('24 años', { exact: true })).toBeVisible();
  await expect(page.getByText('Arenal', { exact: true })).toBeVisible();

  await page.getByLabel('Filtrar personas por equipo').selectOption('Logística');
  await page.getByLabel('Filtrar personas por zona').selectOption('Comuna 1');
  await page.getByLabel('Filtrar por confirmación').selectOption('Tal vez');
  await page.getByLabel('Filtrar por grupo de edad').selectOption('Jóvenes (18–28)');
  await expect(page.getByText('camila.tel@example.invalid', { exact: true })).toBeVisible();

  // Revoke consent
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
  await phoneOnlyDialog.getByLabel('Comuna / Zona', { exact: true }).selectOption('Comuna 2');
  await phoneOnlyDialog.getByRole('combobox', { name: 'Equipo', exact: true }).selectOption('Logística');
  await phoneOnlyDialog.getByRole('checkbox').check();
  await phoneOnlyDialog.getByRole('button', { name: 'Guardar registro', exact: true }).click();
  await page.getByLabel('Buscar personas').fill('3204441122');
  await expect(page.getByText('Jorge Sin Correo', { exact: true })).toBeVisible();
  await expect(page.getByText('Sin correo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();

  // 3) Activities: blank free-text Categoría, Bitácora semana/mes, 4-state Verificada, CSV
  await page.getByRole('button', { name: 'Actividades', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Bitácora/ })).toBeVisible();
  await page.getByRole('button', { name: 'Este mes', exact: true }).click();
  await page.getByRole('button', { name: 'Esta semana', exact: true }).click();

  await page.getByRole('button', { name: 'Nueva actividad', exact: true }).click();
  const taskDialog = page.getByRole('dialog');
  await expect(taskDialog.getByLabel('Categoría (opcional)')).toHaveValue('');
  await taskDialog.getByLabel('Categoría (opcional)').fill('Reunión vecinal');
  await taskDialog.getByLabel('Nombre de actividad').fill('Jornada Comuna 1');
  await taskDialog.getByLabel('Comuna / Zona (opcional)').selectOption('Comuna 1');
  await taskDialog.getByLabel('Notas u observaciones').fill('Llevar planillas físicas');
  await taskDialog.getByRole('button', { name: 'Guardar actividad', exact: true }).click();
  await expect(page.getByText('Llevar planillas físicas', { exact: true })).toBeVisible();
  await expect(page.getByText('Reunión vecinal · Comuna 1', { exact: true })).toBeVisible();

  // Advance status Pendiente -> En progreso -> Completada -> Verificada
  await page.getByRole('button', { name: 'Iniciar Jornada Comuna 1', exact: true }).click();
  await page.getByRole('button', { name: 'Completar Jornada Comuna 1', exact: true }).click();
  await page.getByRole('button', { name: 'Verificar Jornada Comuna 1', exact: true }).click();
  await page.getByLabel('Filtrar actividades por estado').selectOption('Verificada');
  await expect(page.getByRole('table').getByText('Jornada Comuna 1', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click();
  const file = await downloadPromise;
  expect(file.suggestedFilename()).toBe('nexo-actividades.csv');
  const csv = await readFile(await file.path(), 'utf8');
  expect(csv).toContain('Responsable');
  expect(csv).toContain('Prioridad');
  expect(csv).toContain('Comuna / Zona');
  expect(csv).toContain('Notas');
  expect(csv).toContain('Llevar planillas físicas');
  expect(csv).toContain('Reunión vecinal');

  // 4) Reports: Pie chart + Moda by age + Participation chart
  await page.getByRole('button', { name: 'Reportes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Distribución por edad (Moda)', exact: true })).toBeVisible();
  await expect(page.getByText('Moda (grupo predominante)', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Confirmación de participación', exact: true })).toBeVisible();
  await expect(page.locator('.recharts-pie').first()).toBeVisible();

  // 5) Territory: Barrancabermeja focus + city change + map click
  await page.getByRole('button', { name: 'Territorio', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' })).toBeVisible();
  await expect(page.getByLabel('Ciudad de operación')).toHaveValue('Barrancabermeja');
  await page.getByRole('combobox', { name: 'Zona', exact: true }).selectOption('Comuna 1');
  await page.getByLabel('Ciudad de referencia opcional').selectOption('Medellín');
  await expect(page.getByLabel('Municipio o ciudad')).toHaveValue('Medellín');
  await expect(page.getByLabel('Latitud del área')).toHaveValue('6.2442');

  const mapBox = await page.getByRole('region', { name: 'Mapa de zonas operativas de Colombia' }).boundingBox();
  await page.mouse.click(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
  await expect(page.getByText('Punto seleccionado en el mapa.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar zona', exact: true }).click();
  await expect(page.getByText('Zona actualizada', { exact: true })).toBeVisible();

  // 6) Audit: readable record names and Spanish labels
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page.getByText('Camila Prueba Tel', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Jornada Comuna 1', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Estado', { exact: true }).first()).toBeVisible();

  expect(writes).toEqual([]);
});

test('mobile view shows activity status in dashboard and stacks responsive cards without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver simulación con datos ficticios' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible();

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

  await go('Reportes');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await go('Historial');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
