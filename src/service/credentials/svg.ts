/* eslint-disable */
import { resource } from './metadata';
import type { Claims } from './decoder';
// Rebuild only passive SVG geometry/text; never insert remote markup into the DOM.
export async function svgImage(uri: string, integrity: string | undefined, claims: Claims): Promise<string> {
  const source = await resource(uri, integrity);
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('Invalid SVG');
  const tags = new Set(['svg','g','rect','circle','ellipse','line','polyline','polygon','path','text','tspan','title','desc']);
  const attrs = new Set(['viewBox','width','height','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','d','points','fill','stroke','stroke-width','opacity','transform','font-size','font-family','font-weight','text-anchor','dominant-baseline']);
  const ns = 'http://www.w3.org/2000/svg';
  function copy(el: Element): Element | undefined {
    if (!tags.has(el.localName) || el.namespaceURI !== ns) return undefined;
    const out = document.createElementNS(ns, el.localName);
    for (const a of Array.from(el.attributes)) if (attrs.has(a.name) && !/url\s*\(|[<>]/i.test(a.value)) out.setAttribute(a.name,a.value);
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType === 1) { const child = copy(n as Element); if (child) out.appendChild(child); }
      if (n.nodeType === 3) out.appendChild(document.createTextNode((n.textContent ?? '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key: string) => {
        let v: unknown = claims; for (const k of key.split('.')) v = v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v,k) ? (v as Claims)[k] : undefined;
        return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';
      })));
    }
    return out;
  }
  const clean = copy(doc.documentElement); if (!clean) throw new Error('Invalid SVG');
  return URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clean)], {type:'image/svg+xml'}));
}
