// scripts/blog-publisher/seo-markers.cjs
//
// SEO markers every auto-generated post must ship with, checked against the
// prerendered HTML by watchdog.cjs.
//
// The bio block is <AuthorBio>, which renders "About {FOUNDER.name}" and
// "More about {first name}". React's prerender splits the JSX text from the
// expression with <!-- -->, so the HTML reads "More about <!-- -->Yorkis".
// The old check looked for the literal "About the Author", which AuthorBio no
// longer renders, and flagged every post as missing its bio.

const BIO_PATTERNS = [
  /About the Author/,                 // legacy hand-written bio headings
  /More about\s*(?:<!--\s*-->)?\s*\S/, // AuthorBio profile link
];

function missingSeoMarkers(html) {
  const missing = [];
  if (!html.includes('Quick Answer')) missing.push('Quick Answer (TLDR box)');
  if (!BIO_PATTERNS.some((re) => re.test(html))) missing.push('About the Author (bio block)');
  if (!html.includes('BreadcrumbList')) missing.push('BreadcrumbList schema');
  return missing;
}

module.exports = { missingSeoMarkers };
