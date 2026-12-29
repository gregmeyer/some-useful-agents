import { describe, it, expect } from 'vitest';
import { extractContent } from './extract.js';

const body = `<main><h1>Dana Reyes</h1><p>${'I am an operator living and working in Portland. '.repeat(30)}</p></main>`;

describe('a page\'s title is its own', () => {
  it('a profile page that lists the person\'s articles in its JSON-LD keeps the profile\'s title, not the first article\'s', () => {
    const html = `<html><head><title>Dana Reyes - Northwind Ops | LinkedIn</title><meta property="og:title" content="Dana Reyes - Northwind Ops | LinkedIn">
      <script type="application/ld+json">{"@context":"http://schema.org","@graph":[{"@type":"Person","name":"Dana Reyes"},{"@type":"Article","name":"Ops Friday #6: Questions & Answers","headline":"Ops Friday #6: Questions & Answers"}]}</script></head><body>${body}</body></html>`;
    const out = extractContent(html, { maxChars: 500 });
    expect(out.title).toContain('Dana Reyes');
    expect(out.title).not.toContain('Ops Friday');
  });

  it('an article page keeps its headline', () => {
    const html = `<html><head><title>Pilot enters early testing | Trade Wire</title><meta property="og:title" content="Pilot enters early testing">
      <script type="application/ld+json">{"@context":"http://schema.org","@type":"NewsArticle","headline":"Pilot enters early testing"}</script></head><body><article><h1>Pilot enters early testing</h1><p>${'A small group is testing Pilot now. '.repeat(30)}</p></article></body></html>`;
    expect(extractContent(html, { maxChars: 500 }).title).toBe('Pilot enters early testing');
  });
});
