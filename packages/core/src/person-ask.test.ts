import { describe, it, expect } from 'vitest';
import { checkAskPerson, linkedinKey, personAsk } from './person-ask.js';

describe('a person to research', () => {
  it('a LinkedIn profile address is compared by its profile name, whatever else is written around it', () => {
    const key = 'linkedin.com/in/dana-reyes-example';
    for (const u of ['https://www.linkedin.com/in/dana-reyes-example/', 'linkedin.com/in/Dana-Reyes-Example', 'http://uk.linkedin.com/in/dana-reyes-example?trk=x#top', 'https://www.linkedin.com/in/dana-reyes-example/details/experience/']) expect(linkedinKey(u), u).toBe(key);
    expect(linkedinKey('https://www.linkedin.com/in/ren%C3%A9e-example')).toBe('linkedin.com/in/renée-example');
    // Not a profile: a company page, a post, another site.
    for (const u of ['https://www.linkedin.com/company/northwind', 'https://www.linkedin.com/posts/dana_x', 'https://northwind.example/in/dana', '', undefined]) expect(linkedinKey(u), String(u)).toBeUndefined();
  });

  it('is a name, a profile and a company, tidied; the profile is kept in one form', () => {
    expect(checkAskPerson({ name: '  Dana   Reyes ', linkedin: 'linkedin.com/in/Dana-Reyes-Example?x=1', company: 'Northwind Ops' })).toEqual({ name: 'Dana Reyes', linkedin: 'https://www.linkedin.com/in/dana-reyes-example/', company: 'Northwind Ops' });
    expect(checkAskPerson({ name: 'Dana Reyes' })).toEqual({ name: 'Dana Reyes' });
    expect(checkAskPerson('Dana Reyes')).toHaveProperty('error');
    expect(checkAskPerson({ name: 'Dana Reyes', phone: '555' })).toHaveProperty('error');
  });

  it('the question says who, then what the user wants to know', () => {
    expect(personAsk({ name: 'Dana Reyes', company: 'Northwind Ops' }, ' What is new? ')).toBe('Person briefing: Dana Reyes, Northwind Ops. What is new?');
  });
});
