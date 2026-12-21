/**
 * Notes on an artboard drawing: the template habits and text rules the
 * drawing-artboards skill names, found in the SVG text. Fixtures are cut down
 * from real drawings (people's names removed).
 */
import { describe, it, expect } from 'vitest';
import { artboardNotes, formOf } from './svg-lint.js';

const svg = (body: string, size = 'viewBox="0 0 1600 1000"') => `<svg xmlns="http://www.w3.org/2000/svg" ${size}>${body}</svg>`;
const badge = (n: number) => `<circle cx="${String(80 + n * 300)}" cy="120" r="22" fill="#c43"/><text x="${String(80 + n * 300)}" y="128" font-size="24">${String(n)}</text>`;
const card = (n: number) => `<rect x="${String(56 + n * 500)}" y="100" width="460" height="380" rx="18" fill="#fff"/><text x="${String(80 + n * 500)}" y="450" font-size="24">Panel</text>`;

/** The old template: numbered cards, one stamped person, a plank table drawn again and again. */
const template = svg(`
  <defs><g id="adult"><circle cx="0" cy="-60" r="14"/><path d="M-12 -44 L12 -44 L16 0 L-16 0 Z"/></g></defs>
  <text x="56" y="70" font-size="50">A day at the park</text>
  ${[1, 2, 3].map(badge).join('')}${[0, 1, 2].map(card).join('')}
  ${[0, 1, 2].map(() => '<path d="M 100 400 L 300 400 L 300 412 L 100 412 Z M 120 412 L 128 460 M 280 412 L 272 460 L 270 470"/>').join('')}
  <use href="#adult" x="200" y="380"/><use href="#adult" x="700" y="380"/><use xlink:href="#adult" x="1200" y="380"/>
`);

/** A journey: one landscape, a path, short labels by their stops. */
const journey = svg(`
  <rect width="1600" height="1000" fill="#eaf2e3"/>
  <text x="64" y="90" font-size="52">Our park day</text>
  <path d="M 80 900 C 400 700 800 950 1500 600" stroke="#a87" stroke-width="18" fill="none"/>
  <g transform="translate(300 760)"><circle r="40" fill="#e94"/><text x="60" y="8" font-size="24">Snack on the bench</text></g>
  <g transform="translate(900 820)"><text x="60" y="8" font-size="24">The big slide</text></g>
`);

describe('artboardNotes', () => {
  it('names the template habits in the old numbered-card drawing', () => {
    const notes = artboardNotes(template, { form: 'journey' });
    expect(notes.join('\n')).toMatch(/number badges \(1, 2, 3\), but a journey board has no numbers/);
    expect(notes.join('\n')).toMatch(/same person \(#adult\) is stamped 3 times/);
    expect(notes.join('\n')).toMatch(/1 shape is drawn 3 or more times exactly alike/);
    expect(notes.join('\n')).toMatch(/laid out as 3 matching cards; a journey board shouldn't be an even grid/);
  });

  it('a steps board may have badges and cards; the stamped person is still noted', () => {
    const notes = artboardNotes(template, { form: 'steps' }).join('\n');
    expect(notes).not.toMatch(/badges|matching cards/);
    expect(notes).toMatch(/stamped/);
  });

  it('without a form, badges are noted as only for steps', () => {
    expect(artboardNotes(template).join('\n')).toMatch(/only a steps board is numbered/);
  });

  it('a journey drawn as one landscape raises nothing', () => {
    expect(artboardNotes(journey, { form: 'journey' })).toEqual([]);
  });

  it('text: too many sizes, too small (scaled to the canvas), long captions, off the canvas', () => {
    const text = svg(`
      <style>.cap{font-size:14px}</style>
      <text x="56" y="70" font-size="50">Title</text>
      <text x="56" y="200" font-size="24">One two three four five six seven eight nine ten</text>
      <text x="56" y="300" style="font-size:20px">Label</text>
      <text class="cap" x="1700" y="300">Lost</text>
    `);
    const notes = artboardNotes(text, { form: 'hero' }).join('\n');
    expect(notes).toMatch(/4 text sizes \(14, 20, 24, 50\)/);
    expect(notes).toMatch(/too small to read \(14\); nothing under 18/);
    expect(notes).toMatch(/1 caption is over 8 words \("One two three/);
    expect(notes).toMatch(/1 piece of text is placed past the edge of the canvas \("Lost"\)/);
    // On a canvas 800 wide, 12 is 24 at 1600: big enough.
    expect(artboardNotes(svg('<text x="10" y="20" font-size="12">Fine</text>', 'viewBox="0 0 800 500"'))).toEqual([]);
  });

  it('a before-after or a wireframe keeps its frames', () => {
    const framed = svg([0, 1, 2].map(card).join(''));
    expect(artboardNotes(framed, { form: 'wireframe' })).toEqual([]);
    expect(artboardNotes(framed, { form: 'before-after' })).toEqual([]);
  });

  it('formOf reads the FORM line of a reply', () => {
    expect(formOf('TITLE: Park\nFORM: Journey\nPLAN: …\n<svg/>')).toBe('journey');
    expect(formOf('<svg/>')).toBe('');
  });

  it('text set straight on a picture is noted; on a solid callout, or off the picture, it is not', () => {
    const pic = '<image href="data:image/png;base64,AA==" x="900" y="140" width="644" height="429"/>';
    expect(artboardNotes(svg(`${pic}<text x="930" y="420" font-size="26">Bare on the shot</text>`)).join('\n')).toMatch(/1 piece of text sits straight on a picture \("Bare on the shot"\)/);
    expect(artboardNotes(svg(`${pic}<rect x="910" y="380" width="400" height="80" fill="#1c1917"/><text x="930" y="420" font-size="26">On a callout</text>`))).toEqual([]);
    expect(artboardNotes(svg(`${pic}<text font-size="26"><tspan x="56" y="420">Beside it</tspan></text>`))).toEqual([]);
    // A see-through wash isn't a ground.
    expect(artboardNotes(svg(`${pic}<rect x="900" y="140" width="644" height="429" fill="#fff" opacity="0.4"/><text x="930" y="420" font-size="26">Still bare</text>`)).join('\n')).toMatch(/straight on a picture/);
  });
});

