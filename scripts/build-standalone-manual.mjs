import fs from 'node:fs/promises';
import path from 'node:path';

const MANUAL_DIR = path.resolve('public/manual');
const SOURCE_HTML = path.resolve('public/manual.html');
const OUT_ROOT = path.resolve('../Manual-Interactivo-Nexo-Gestion.html');
const OUT_REPO = path.resolve('Manual-Interactivo-Nexo-Gestion.html');
const ARTIFACT_HTML =
  'C:\\Users\\Isabel\\.gemini\\antigravity\\brain\\3b1ce782-c5a5-47fd-9f8f-489b5dfe9d0d\\manual_interactivo.html';

const IMAGES = [
  '01-portada.png',
  '02-resumen.png',
  '03-equipos.png',
  '04-territorio.png',
  '05-usuarios.png',
  '06-personas.png',
  '07-actividades.png',
  '08-reportes.png',
  '09-movil-menu.png',
  '10-movil-tarjetas.png',
];

async function main() {
  let publicHtml = await fs.readFile(SOURCE_HTML, 'utf8');
  let artifactHtml = await fs.readFile(ARTIFACT_HTML, 'utf8');

  for (const filename of IMAGES) {
    const buf = await fs.readFile(path.join(MANUAL_DIR, filename));
    const dataUri = `data:image/png;base64,${buf.toString('base64')}`;

    publicHtml = publicHtml.replaceAll(`./manual/${filename}`, dataUri);
    publicHtml = publicHtml.replaceAll(`/manual/${filename}`, dataUri);

    artifactHtml = artifactHtml.replaceAll(`./${filename}`, dataUri);
  }

  await fs.writeFile(OUT_ROOT, publicHtml, 'utf8');
  await fs.writeFile(OUT_REPO, publicHtml, 'utf8');
  await fs.writeFile(ARTIFACT_HTML, artifactHtml, 'utf8');

  for (const target of [OUT_ROOT, OUT_REPO, ARTIFACT_HTML]) {
    const stat = await fs.stat(target);
    console.log(`${target} -> ${(stat.size / 1024).toFixed(1)} KB`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
