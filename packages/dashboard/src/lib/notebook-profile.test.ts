import { describe, it, expect } from 'vitest';
import { givenFor, profileSubject, readResearch, aboutFrom, profileContext, withGivenLinkedIn, withGivenSite, mainCompany, PERSON_ASK, COMPANY_ASK } from './notebook-profile.js';

describe('a profile step\'s research', () => {
  it('is about its subject, else the notebook\'s title without "Prepare for a meeting with"', () => {
    expect(profileSubject({ title: 'Anything' }, { subject: 'Dana Reyes' })).toBe('Dana Reyes');
    expect(profileSubject({ title: 'Prepare for meeting with Dana Reyes' }, {})).toBe('Dana Reyes');
    expect(profileSubject({ title: 'Get ready for a call with Acme Robotics' }, {})).toBe('Acme Robotics');
    expect(profileSubject({ title: 'Learn about Maya Chen' }, {})).toBe('Maya Chen');
    expect(profileSubject({ title: 'Buy a used car' }, {})).toBe('Buy a used car');
  });

  it('reads research-one\'s JSON, keeps facts with their sources, and leaves out what steers the step', () => {
    const f = readResearch('log line\n{"found": {"kind": {"value": "person"}, "role": {"value": "COO", "source": "https://x.example", "quote": "COO"}, "photo_url": {"value": "https://x.example/a.png"}, "location": {"value": ""}}, "not_found": ["background", "photo_url"], "summary": "A COO."}');
    expect(f).toMatchObject({ notFound: ['background', 'photo_url'], summary: 'A COO.' });
    expect(aboutFrom(f!, PERSON_ASK)).toEqual({ facts: [{ key: 'role', label: 'Role', value: 'COO', source: 'https://x.example', quote: 'COO' }], notFound: ['Background'] });
    expect(readResearch('no json')).toBeUndefined();
    expect(readResearch(undefined)).toBeUndefined();
  });

  it('tells the researcher the links you gave first, then what it is for and the meeting', () => {
    const nb = { statement: 'Help me prepare for a meeting with Dana Reyes.', params: ['Dana Reyes'], meeting: { goal: 'a partnership', notes: 'Profile: https://www.linkedin.com/in/dana-reyes/' } };
    const c = profileContext(nb);
    expect(c.startsWith('Links you were given about them')).toBe(true);
    expect(c).toContain('https://www.linkedin.com/in/dana-reyes/');
    expect(c).toContain('Meeting goal: a partnership');
    expect(c).toContain('Already known: Profile:');
    expect(profileContext({ statement: 'Meet Dana.', params: [] })).toBe('Meet Dana.');
  });

  it('keeps a LinkedIn profile you gave as their LinkedIn, over one found, and not as missing', () => {
    const found = { facts: [{ key: 'role', label: 'Role', value: 'COO' }, { key: 'linkedin', label: 'LinkedIn', value: 'https://linkedin.com/in/someone-else' }], notFound: ['Based in'] };
    const given = 'https://www.linkedin.com/in/dana-reyes/';
    expect(withGivenLinkedIn(found, [given]).facts).toEqual([{ key: 'role', label: 'Role', value: 'COO' }, { key: 'linkedin', label: 'LinkedIn', value: given, source: given }]);
    expect(withGivenLinkedIn({ facts: [], notFound: ['LinkedIn', 'Based in'] }, [given]).notFound).toEqual(['Based in']);
    // A post or a company page isn't their profile.
    const notProfile = { facts: [], notFound: ['LinkedIn'] };
    expect(withGivenLinkedIn(notProfile, ['https://www.linkedin.com/posts/dana_x', 'https://www.linkedin.com/company/acme'])).toBe(notProfile);
  });

  it('keeps a number given as a range ("2–10"), as research-one gives sizes and amounts', () => {
    const f = readResearch('{"found": {"size": {"value": {"min": 2, "max": 10}, "source": "https://x.example"}, "revenue": {"value": {"min": 1000000}}, "founded": {"value": {"min": 2019, "max": 2019}}, "stage": {"value": {}}}, "not_found": []}')!;
    expect(aboutFrom(f, COMPANY_ASK).facts.map((x) => [x.key, x.value])).toEqual([['size', '2–10'], ['revenue', '1,000,000+'], ['founded', '2019']]);
  });

  it('keeps the company you settled as theirs; the research\'s other answer, and the one before, become other companies', () => {
    const facts = [{ key: 'organization', label: 'Company', value: 'Blueprint Ventures', source: 'https://blueprint.example' }, { key: 'company_website', label: 'Company website', value: 'https://blueprint.example' }, { key: 'role', label: 'Role', value: 'CEO' }];
    const settled = { name: 'Steven Gelley', facts: [{ key: 'organization', label: 'Company', value: 'ARV', at: 'x' }], updatedAt: 'x',
      conflicts: [{ fact: 'organization', label: 'Company', question: '?', at: 'x', claims: [{ value: 'ARV' }, { value: 'Arrive' }], settled: { value: 'ARV', by: 'you' as const, at: 'x', source: 'https://arvfirm.com/team/' } }] };
    expect(mainCompany(settled, facts, 'https://blueprint.example')).toEqual({
      org: 'ARV',
      facts: [{ key: 'organization', label: 'Company', value: 'ARV', source: 'https://arvfirm.com/team/' }, { key: 'role', label: 'Role', value: 'CEO' }],
      also: [{ name: 'Blueprint Ventures', source: 'https://blueprint.example' }],
    });
    // Nothing settled: the research's answer is theirs, and the one before is another.
    const before = { name: 'Dana', facts: [{ key: 'organization', label: 'Company', value: 'Acme', at: 'x' }], updatedAt: 'x' };
    expect(mainCompany(before, facts)).toMatchObject({ org: 'Blueprint Ventures', also: [{ name: 'Acme' }] });
    expect(mainCompany(undefined, facts)).toMatchObject({ org: 'Blueprint Ventures', also: [] });
  });

  it('the site you gave for the organization a briefing is on is its site, over a namesake found by research', () => {
    const site = 'https://www.acmetrails.example/';
    const namesake = { facts: [{ key: 'website', label: 'Website', value: 'https://acme-trails.other.example', source: 'https://dir.example/acme' }, { key: 'industry', label: 'Industry', value: 'Travel' }], notFound: [] };
    expect(withGivenSite(namesake, site).facts).toEqual([{ key: 'industry', label: 'Industry', value: 'Travel' }, { key: 'website', label: 'Website', value: site, source: site }]);
    // Not found by research: the given one fills it. The same host found: left as research gave it. None given: untouched.
    expect(withGivenSite({ facts: [], notFound: ['Website', 'Size'] }, site)).toEqual({ facts: [{ key: 'website', label: 'Website', value: site, source: site }], notFound: ['Size'] });
    const same = { facts: [{ key: 'website', label: 'Website', value: 'https://acmetrails.example/about', source: 'https://acmetrails.example/about' }], notFound: [] };
    expect(withGivenSite(same, site)).toBe(same);
    expect(withGivenSite(namesake, undefined)).toBe(namesake);
  });

  it('with several things given, a fact names the one that says it, so its page can be found again', () => {
    const page = (host: string, said: string) => ({ key: host, label: `the page you named, ${host}`, state: 'given' as const, at: '2026-12-28T00:00:00.000Z', text: `https://${host}/about\n${said}` });
    const nb = { given: [page('danareyes.example', "I'm the founder and CEO of Northwind Ops."), page('linkedin.com', 'An operator living and working in Portland.')] };
    expect(givenFor(nb, 'the founder and CEO of Northwind Ops')).toBe('the page you named, danareyes.example');
    // Neither says it, or the quote is too short to tell: the general words, as before.
    expect(givenFor(nb, 'She sails most weekends, she told me.')).toBe('what you gave it');
    expect(givenFor(nb, undefined)).toBe('what you gave it');
    expect(givenFor({ given: [nb.given[0]!] }, undefined)).toBe('the page you named, danareyes.example');
  });
});
