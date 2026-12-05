// scripts/blog-publisher/__tests__/seo-markers.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { missingSeoMarkers } = require('../seo-markers.cjs');

const SCHEMA = '<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>';
const TLDR = '<div>Quick Answer</div>';
// Exact prerendered AuthorBio markup from the live Wasaga Beach post, 2026-12-05.
const LIVE_BIO = '<div class="font-sans text-[10px] uppercase tracking-[0.3em] text-brand-gold-dark mb-2">About <!-- -->Yorkis Estevez</div>'
  + '<p>Bio text</p><a href="/about/yorkis-estevez">More about <!-- -->Yorkis<!-- --> →</a>';

test('prerendered AuthorBio counts as the bio block', () => {
  assert.deepEqual(missingSeoMarkers(TLDR + LIVE_BIO + SCHEMA), []);
});

test('legacy "About the Author" heading still counts as the bio block', () => {
  assert.deepEqual(missingSeoMarkers(TLDR + '<h3>About the Author</h3>' + SCHEMA), []);
});

test('a page with no bio is flagged', () => {
  assert.deepEqual(missingSeoMarkers(TLDR + SCHEMA), ['About the Author (bio block)']);
});

test('a site-wide "About Us" nav link is not mistaken for the bio', () => {
  assert.deepEqual(missingSeoMarkers(TLDR + '<a href="/about">About Us</a>' + SCHEMA), ['About the Author (bio block)']);
});

test('all three markers missing are all reported', () => {
  assert.deepEqual(missingSeoMarkers('<html></html>'), [
    'Quick Answer (TLDR box)', 'About the Author (bio block)', 'BreadcrumbList schema',
  ]);
});
