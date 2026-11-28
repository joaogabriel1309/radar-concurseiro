import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const executar = promisify(execFile);

/** Página com menos que isso de texto é tratada como imagem escaneada. */
const MINIMO_CARACTERES = 200;

/** OCR depende de `pdftoppm` (poppler) e `tesseract` com o idioma "por" instalados. */
export async function ocrDisponivel(): Promise<boolean> {
  try {
    await Promise.all([executar('pdftoppm', ['-v']), executar('tesseract', ['--version'])]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Completa com OCR as páginas que vieram sem texto (manual, seção 8.2).
 * Devolve o texto de todas as páginas e quantas passaram por OCR.
 */
export async function completarComOcr(
  pdf: Uint8Array,
  paginas: string[],
  concorrencia = 4,
): Promise<{ paginas: string[]; ocr: number }> {
  const vazias = paginas.flatMap((texto, i) =>
    texto.replace(/\s/g, '').length < MINIMO_CARACTERES ? [i] : [],
  );
  if (!vazias.length) return { paginas, ocr: 0 };

  const pasta = await mkdtemp(join(tmpdir(), 'radar-ocr-'));
  const resultado = [...paginas];
  try {
    const arquivo = join(pasta, 'edicao.pdf');
    await writeFile(arquivo, pdf);
    const fila = [...vazias];
    const trabalhar = async () => {
      for (let i = fila.shift(); i !== undefined; i = fila.shift()) {
        const imagem = join(pasta, `p${i + 1}`);
        await executar('pdftoppm', [
          '-f',
          `${i + 1}`,
          '-l',
          `${i + 1}`,
          '-r',
          '200',
          '-gray',
          '-png',
          '-singlefile',
          arquivo,
          imagem,
        ]);
        const { stdout } = await executar('tesseract', [`${imagem}.png`, 'stdout', '-l', 'por'], {
          maxBuffer: 20 * 1024 * 1024,
        });
        resultado[i] = `${paginas[i]}\n${stdout}`;
        await rm(`${imagem}.png`, { force: true });
      }
    };
    await Promise.all(Array.from({ length: concorrencia }, trabalhar));
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
  return { paginas: resultado, ocr: vazias.length };
}
