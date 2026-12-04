/* eslint-disable */
'use client';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import type { Credential } from '@/service/credentials/decoder';
import { localized, metadata } from '@/service/credentials/metadata';
import type { Metadata } from '@/service/credentials/metadata';
import { svgImage } from '@/service/credentials/svg';
const hidden = new Set(['iss','sub','vct','vct#integrity','iat','nbf','exp','cnf','status','jti']);
const color = (v: string | undefined, fallback: string): string => typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback;
export default function CredentialCard({ credential }: {credential: Credential}): JSX.Element {
  const locale = useLocale(); const de = locale.startsWith('de');
  const [metadataFailed,setMetadataFailed] = useState(false); const [meta,setMeta] = useState<Metadata>(); const [image,setImage] = useState<string>();
  useEffect(() => { let active = true; setMeta(undefined); setMetadataFailed(false); if (credential.format === 'SD-JWT VC') metadata(credential.type,credential.integrity).then(m => { if(active) setMeta(m); }).catch(() => {if(active)setMetadataFailed(true);}); return () => {active=false;}; },[credential]);
  const display = localized(meta?.display,locale); const simple = display?.rendering?.simple;
  useEffect(() => { let active = true; let blob: string | undefined; setImage(undefined);
    const template = display?.rendering?.svg_templates?.[0];
    if (template?.uri) svgImage(template.uri,template['uri#integrity'],credential.claims).then(u => { if(active) {blob=u;setImage(u);} else URL.revokeObjectURL(u); }).catch(() => {});
    return () => {active=false;if(blob) URL.revokeObjectURL(blob);};
  },[display,credential]);
  const [logo,setLogo] = useState<string>();
  useEffect(() => {let active=true; let blob: string | undefined;setLogo(undefined); const l=simple?.logo;
    // Only passive SVG logos; use the same sanitizer as templates.
    if(l?.uri) svgImage(l.uri,l['uri#integrity'],{}).then(u=>{if(active){blob=u;setLogo(u);}else URL.revokeObjectURL(u);}).catch(()=>{});
    return ()=>{active=false;if(blob) URL.revokeObjectURL(blob);};
  },[simple]);
  const entries = Object.entries(credential.claims).filter(([k])=>!hidden.has(k));
  const label = (k: string): string => localized(meta?.claims?.find(c=>Array.isArray(c.path)&&c.path.length===1&&c.path[0]===k)?.display,locale)?.label ?? k;
  const show = (v: unknown): string => typeof v === 'string' ? v : JSON.stringify(v) ?? '';
  return <article className="border rounded-4 p-3" style={{width:'100%',maxWidth:440,overflowWrap:'anywhere'}}>
    <div className="rounded-3 p-3" style={{backgroundColor:color(simple?.background_color,'#163e68'),color:color(simple?.text_color,'#ffffff')}}>
      {logo && <img src={logo} alt={simple?.logo?.alt_text ?? ''} style={{maxWidth:100,maxHeight:48}} />}
      <small>{credential.format}</small><h2 className="h5 mt-2">{display?.name ?? meta?.name ?? (credential.type || (de?'Nachweis':'Credential'))}</h2>
      {image ? <img src={image} alt={display?.name ?? credential.type} style={{width:'100%'}} /> : entries.slice(0,4).map(([k,v])=><div key={k}><small>{label(k)}</small><div>{show(v)}</div></div>)}
      <small>{credential.issuer}</small>
    </div>
    {(display?.description || meta?.description) && <p className="mt-2">{display?.description ?? meta?.description}</p>}{metadataFailed && <small>{de?'Typ-Metadaten nicht verfügbar (URL, CORS oder Integrität prüfen).':'Type metadata unavailable (check URL, CORS or integrity).'}</small>}
    <details className="mt-3"><summary>{de?'Details anzeigen':'Show details'}</summary><dl>{entries.map(([k,v])=><div key={k}><dt>{label(k)}</dt><dd>{show(v)}</dd></div>)}</dl><small>{de?'Dekodiert, nicht kryptografisch verifiziert.':'Decoded, not cryptographically verified.'}</small></details>
  </article>;
}
