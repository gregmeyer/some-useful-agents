import { describe, it, expect } from 'vitest';
import { pickLinkedPages, SITE_LINKED_MAX } from './site-links.js';

describe('the pages a read glances at beside a page', () => {
  const links = [
    { text: 'Log in', href: '/login' },
    { text: 'Product', href: '/product' },
    { text: 'Customers', href: 'https://www.linear.example/customers' },
    { text: 'Pricing', href: '/pricing#plans' },
    { text: 'Pricing', href: '/pricing' },
    { text: 'Blog', href: '/blog' },
    { text: 'Privacy', href: '/privacy' },
    { text: 'Twitter', href: 'https://x.example/linear' },
    { text: 'Docs', href: 'https://docs.other.example/faq' },
    { text: 'About us', href: '/about' },
    { text: 'FAQ', href: '/faq' },
    { text: 'Case studies', href: '/case-studies' },
    { text: 'Home', href: '/' },
    { text: 'Whitepaper', href: '/pricing.pdf' },
  ];

  it('are its links to the same site, by what a visitor goes for, one of each kind first, at most five', () => {
    const got = pickLinkedPages('https://linear.example/', links);
    expect(got.map((g) => [g.kind, g.url])).toEqual([
      ['pricing', 'https://linear.example/pricing'],
      ['customers', 'https://www.linear.example/customers'],
      ['how it works', 'https://linear.example/product'],
      ['about', 'https://linear.example/about'],
      ['questions', 'https://linear.example/faq'],
    ]);
    expect(got).toHaveLength(SITE_LINKED_MAX);
    // Asked for fewer, or for more than five: never more than five.
    expect(pickLinkedPages('https://linear.example/', links, 2).map((g) => g.kind)).toEqual(['pricing', 'customers']);
    expect(pickLinkedPages('https://linear.example/', links, 50)).toHaveLength(5);
  });

  it('never the page itself, a sign-in, a legal page, a blog, a file, or another site', () => {
    const urls = pickLinkedPages('https://linear.example/', links, 5).map((g) => g.url).join(' ');
    for (const not of ['/login', '/blog', '/privacy', 'x.example', 'docs.other', '.pdf']) expect(urls).not.toContain(not);
    expect(pickLinkedPages('https://linear.example/pricing', [{ text: 'Pricing', href: '/pricing/' }])).toEqual([]);
    expect(pickLinkedPages('not a url', links)).toEqual([]);
  });
});
