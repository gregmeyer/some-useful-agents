/** A free photo: only licences anyone may share with a credit, only photos, big enough for a poster. */
import { describe, it, expect } from 'vitest';
import { freePhotos, searchFreePhotos } from './free-photo.js';

const page = (title: string, licence: string, o: { w?: number; h?: number; mime?: string; artist?: string; index?: number; cats?: string } = {}) => ({
  title: `File:${title}.jpg`, index: o.index ?? 1,
  imageinfo: [{ thumburl: `https://upload.wikimedia.org/thumb/${title}.jpg`, thumbwidth: 1600, thumbheight: 1200, width: o.w ?? 3000, height: o.h ?? 2250, mime: o.mime ?? 'image/jpeg', descriptionurl: `https://commons.wikimedia.org/wiki/File:${title}.jpg`,
    extmetadata: { LicenseShortName: { value: licence }, Artist: { value: o.artist ?? '<a href="//x">Jo Photo</a>' }, Categories: { value: o.cats ?? 'Hot dogs' } } }],
});

describe('free photos', () => {
  it('keeps CC0, public domain, CC BY and CC BY-SA photos, best first, with a credit line', () => {
    const out = freePhotos([page('Second', 'Public domain', { index: 2 }), page('First', 'CC BY-SA 4.0', { index: 1 }), page('Zero', 'CC0', { index: 3 }), page('By', 'CC BY 2.0', { index: 4 })]);
    expect(out.map((p) => p.title)).toEqual(['First', 'Second', 'Zero', 'By']);
    expect(out[0]).toMatchObject({ credit: 'Photo: Jo Photo, CC BY-SA 4.0, via Wikimedia Commons', licence: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:First.jpg', width: 1600, height: 1200 });
  });

  it('drops non-free licences, non-photos, small or oddly shaped pictures, and logos, maps and drawings', () => {
    expect(freePhotos([
      page('Nc', 'CC BY-NC 2.0'), page('Nd', 'CC BY-ND 4.0'), page('Fair', 'Fair use'),
      page('Gif', 'CC0', { mime: 'image/gif' }), page('Small', 'CC0', { w: 800, h: 600 }), page('Strip', 'CC0', { w: 5000, h: 1000 }),
      page('Brand logo', 'CC0'), page('Street map', 'CC0'), page('Plain', 'CC0', { cats: 'Drawings of food' }),
    ])).toEqual([]);
  });

  it('searches Commons for bitmaps of the thing; nothing to search, nothing found', async () => {
    let asked = '';
    const out = await searchFreePhotos('  hot   dog ', { fetchJson: async (u) => { asked = u; return { query: { pages: [page('Dog', 'CC0')] } }; } });
    expect(new URL(asked).searchParams.get('gsrsearch')).toBe('hot dog filetype:bitmap');
    expect(new URL(asked).searchParams.get('gsrnamespace')).toBe('6');
    expect(out.map((p) => p.title)).toEqual(['Dog']);
    expect(await searchFreePhotos(' ', { fetchJson: async () => { throw new Error('not asked'); } })).toEqual([]);
    expect(await searchFreePhotos('hot dog', { fetchJson: async () => ({}) })).toEqual([]);
  });
});
