/**
 * Archive an answer in one press: from a card on the answers list (you stay
 * on that tab), beside Reopen on a decided answer, under More on an active
 * one, and Restore from the Archived tab.
 */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { S, makeApp, COOKIE, PORT } from './notebooks.test-kit.js';

describe('archive an answer in one press', () => {
  const post = (app: Awaited<ReturnType<typeof makeApp>>, path: string, body: Record<string, string>) => request(app).post(path).set('Host', `127.0.0.1:${PORT}`).set('Origin', `http://127.0.0.1:${PORT}`).set('Cookie', COOKIE).type('form').send(body);
  const get = async (app: Awaited<ReturnType<typeof makeApp>>, path: string) => (await request(app).get(path).set('Host', `127.0.0.1:${PORT}`).set('Cookie', COOKIE)).text;

  it('a list card archives and comes back to the same tab; the Archived tab restores', async () => {
    const app = await makeApp();
    const { NotebookStore } = await import('@some-useful-agents/core');
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const nb = store.create({ title: 'Pick a standing desk' });
    store.decide(nb.id, 'The oak one');

    const list = await get(app, '/notebooks?status=decided');
    expect(list).toContain(`action="/notebooks/${nb.id}/archive" class="nbl-card__archive"`);
    expect(list).toMatch(/name="back" value="\/notebooks\?status=decided/);
    expect(list).toContain('aria-label="Archive Pick a standing desk"');

    const res = await post(app, `/notebooks/${nb.id}/archive`, { archived: '1', back: '/notebooks?status=decided' });
    expect(res.status).toBe(303);
    expect(res.headers.location).toMatch(/^\/notebooks\?status=decided&flash=/);
    expect(decodeURIComponent(res.headers.location)).toContain('Archived “Pick a standing desk”. Restore it from the Archived tab.');
    expect(store.get(nb.id)!.archivedAt).toBeTruthy();

    const archivedTab = await get(app, '/notebooks?status=archived');
    expect(archivedTab).toContain('aria-label="Restore Pick a standing desk"');
    const back = await post(app, `/notebooks/${nb.id}/archive`, { archived: '0', back: '/notebooks?status=archived' });
    expect(back.headers.location).toMatch(/^\/notebooks\?status=archived&flash=/);
    expect(store.get(nb.id)!.archivedAt).toBeFalsy();

    // A back that would leave the site is ignored.
    const away = await post(app, `/notebooks/${nb.id}/archive`, { archived: '1', back: '//evil.example/' });
    expect(away.headers.location).toMatch(/^\/notebooks\?flash=/);
  });

  it('the answer page: Archive beside Reopen once decided, under More while active, none once archived', async () => {
    const app = await makeApp();
    const { NotebookStore } = await import('@some-useful-agents/core');
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const archiveForm = (id: string) => `action="/notebooks/${id}/archive" class="nb-archive"`;

    const decided = store.create({ title: 'Pick a kettle' });
    store.decide(decided.id, 'The steel one');
    const page = await get(app, `/notebooks/${decided.id}`);
    expect(page).toContain(archiveForm(decided.id));
    expect(page.indexOf('class="nb-reopen"')).toBeLessThan(page.indexOf(archiveForm(decided.id)));
    expect(page.indexOf(archiveForm(decided.id))).toBeLessThan(page.indexOf('data-nb-act-name="more"'));

    const active = store.create({ title: 'Pick a toaster' });
    const activePage = await get(app, `/notebooks/${active.id}`);
    expect(activePage.indexOf(archiveForm(active.id))).toBeGreaterThan(activePage.indexOf('data-nb-act-name="more"'));

    store.archive(active.id);
    expect(await get(app, `/notebooks/${active.id}`)).not.toContain(archiveForm(active.id));
  });
});
