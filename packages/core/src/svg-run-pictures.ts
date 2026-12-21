/**
 * Pictures kept with a run, put into a drawing by name. A drawing can't
 * fetch anything (cleanSvg takes it out), and a model shouldn't paste a
 * screenshot's bytes into one, so a drawing refers to a picture this run
 * already kept (`<image href="run:web-1.png"/>`, a web-screenshot's file).
 * The reference is held aside as an in-drawing link while the drawing is
 * cleaned, then replaced with the picture's data. Only a file of this run's,
 * by its plain name, and not too big.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RUN_FILE_NAME } from './run-files.js';

/** The biggest picture put into a drawing, in bytes. */
export const RUN_PICTURE_MAX_BYTES = 4 * 1024 * 1024;
/** At most this many run pictures in one drawing. */
export const RUN_PICTURES_MAX = 4;

const HOLD = '#sua-run-picture-';

/**
 * The drawing with each `run:NAME` picture held aside, and `restore` to put
 * the pictures back in (as data) once it's cleaned. An error when a name
 * isn't one of this run's pictures, or there's no run to look in.
 */
export function holdRunPictures(svg: string, runDir: string | undefined): { svg: string; restore: (clean: string) => string } | { error: string } {
  const names: string[] = [];
  let problem = '';
  const held = svg.replace(/(\s(?:xlink:)?href\s*=\s*)(["'])run:([^"']*)\2/gi, (_all, pre: string, q: string, raw: string) => {
    const name = raw.trim();
    if (problem) return `${pre}${q}${q}`;
    if (!runDir) { problem = 'A run picture (run:…) can only be used inside a run.'; return `${pre}${q}${q}`; }
    if (!RUN_FILE_NAME.test(name)) { problem = `"run:${name}" isn't a picture name this run keeps (like web-1.png).`; return `${pre}${q}${q}`; }
    const path = join(runDir, name);
    if (!existsSync(path)) { problem = `This run has no picture named ${name}.`; return `${pre}${q}${q}`; }
    if (statSync(path).size > RUN_PICTURE_MAX_BYTES) { problem = `${name} is too big to put in a drawing (over ${String(RUN_PICTURE_MAX_BYTES / 1024 / 1024)} MB).`; return `${pre}${q}${q}`; }
    let i = names.indexOf(name);
    if (i < 0) { names.push(name); i = names.length - 1; }
    return `${pre}${q}${HOLD}${String(i)}${q}`;
  });
  if (problem) return { error: problem };
  if (names.length > RUN_PICTURES_MAX) return { error: `A drawing can use at most ${String(RUN_PICTURES_MAX)} run pictures.` };
  const data = names.map((n) => `data:image/png;base64,${readFileSync(join(runDir!, n)).toString('base64')}`);
  return {
    svg: held,
    restore: (clean) => clean.replace(new RegExp(`${HOLD}(\\d+)`, 'g'), (all, i: string) => data[Number(i)] ?? all),
  };
}
