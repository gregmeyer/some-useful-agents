// The bundle's stand-in for the libraries sua reads web pages with (a
// browser, HTML parsers). The notebook store imports the code that uses
// them, but the app never reads a page; anything that tries says so.
const no = () => { throw new Error('Reading web pages is not part of the sua app bundle.'); };
module.exports = new Proxy(function () {}, { get: (_t, k) => (k === '__esModule' ? false : k === 'default' ? module.exports : no), apply: no, construct: no });
