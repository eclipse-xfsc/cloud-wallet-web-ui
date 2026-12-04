/* eslint-disable */
'use client';
import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';
import { genericFetch, useApiData } from '@/service/apiService';
import { useKeycloak } from '@react-keycloak/web';
import { useLocale } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button, Container, Form, Table, Alert, Modal, Dropdown } from 'react-bootstrap';
import { draftKey, presentationDraftEvent } from '@/components/wallet-ui/IncomingRequests';
import { incoming, type Incoming } from '@/service/credentials/incoming';
import { decode, type Credential } from '@/service/credentials/decoder';
import CredentialCard from '@/components/credentials/CredentialCard';
interface Descriptor {id?:string;name?:string;purpose?:string;constraints?:{fields?:Array<{path?:string[];optional?:boolean;filter?:unknown}>};}
interface Entry {id:string; requestId?:string; clientId?:string; responseUri?:string; state?:string; lastUpdateTimeStamp?:string; presentationDefinition?:{name?:string;purpose?:string;input_descriptors?:Descriptor[]};}
export default function Presentations(): JSX.Element {
  const {keycloak}=useKeycloak(); const de=useLocale().startsWith('de');
  const tr=(a:string,b:string)=>de?a:b;
  const {data,isLoading}=useApiData<Entry[]>('presentationList',`${getRuntimeApiConfig().apiUrl}/presentations`,{headers:{Authorization:`Bearer ${keycloak.token}`},method:'GET'});
  const [link,setLink]=useState(''); const [drafts,setDrafts]=useState<Incoming[]>([]);
  const [importOpen,setImportOpen]=useState(false); const [error,setError]=useState('');
  const [entry,setEntry]=useState<Entry>(); const [draft,setDraft]=useState<Incoming>();
  const [credentials,setCredentials]=useState<Credential[]>([]); const [loading,setLoading]=useState(false); const [loadError,setLoadError]=useState(false);
  const [selected,setSelected]=useState<Record<string,string>>({});
  useEffect(()=>{const load=()=>{try{setDrafts(keycloak.subject?JSON.parse(sessionStorage.getItem(draftKey(keycloak.subject))??'[]'):[]);}catch{setDrafts([]);}};load();window.addEventListener(presentationDraftEvent,load);return()=>window.removeEventListener(presentationDraftEvent,load);},[keycloak.subject]);
  useEffect(()=>{setEntry(undefined);setDraft(undefined);setSelected({});setCredentials([]);},[keycloak.subject]);
  useEffect(()=>{if(!entry&&!draft)return;let active=true;setLoading(true);setLoadError(false);setCredentials([]);setSelected({});
    void genericFetch<{credentials:Record<string,string>}>(`${getRuntimeApiConfig().apiUrl}/credentials`,{method:'POST',headers:{Authorization:`Bearer ${keycloak.token}`},body:JSON.stringify({})}).then(async result=>{
      const decoded=await Promise.allSettled(Object.entries(result.credentials??{}).map(([id,raw])=>decode(id,raw)));
      if(active){setCredentials(decoded.flatMap(r=>r.status==='fulfilled'?[r.value]:[]));setLoadError(decoded.some(r=>r.status==='rejected'));}
    }).catch(()=>{if(active)setLoadError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
  },[entry,draft,keycloak.subject]);
  function remove(link:string):void {if(!keycloak.subject)return;const next=drafts.filter(d=>d.link!==link);sessionStorage.setItem(draftKey(keycloak.subject),JSON.stringify(next));setDrafts(next);setDraft(undefined);}
  const descriptors=entry?.presentationDefinition?.input_descriptors??[];
  // Preview only: simple claim presence, not a Presentation Exchange validator.
  function candidates(d:Descriptor):Credential[]{return credentials.filter(c=>(d.constraints?.fields??[]).every(f=>f.optional|| (f.path??[]).some(p=>{const m=/^\$\.(?:vc\.credentialSubject\.|credentialSubject\.)?([\w-]+)$/.exec(p);return !!m&&Object.prototype.hasOwnProperty.call(c.claims,m[1]);})));}
  return <Container fluid>
    <div className="d-flex justify-content-between gap-2 mb-4"><h1 className="mb-0">{tr('Präsentationen','Presentations')}</h1><Dropdown><Dropdown.Toggle>{tr('Hinzufügen','Add')}</Dropdown.Toggle><Dropdown.Menu><Dropdown.Item onClick={()=>{setError('');setImportOpen(true);}}>{tr('Anfrage-Link einfügen','Paste request link')}</Dropdown.Item></Dropdown.Menu></Dropdown></div>
    {isLoading?<p>{tr('Lädt…','Loading…')}</p>:<Table responsive hover><thead><tr><th>{tr('Anfragender','Requester')}</th><th>{tr('Nachweise / Zweck','Credentials / purpose')}</th><th>Status</th><th>{tr('Aktualisiert','Updated')}</th><th>{tr('Aktion','Action')}</th></tr></thead><tbody>
      {(Array.isArray(data)?data:[]).map((p,i)=><tr key={p.id??i}><td style={{overflowWrap:'anywhere'}}>{p.clientId||p.responseUri||'—'}</td><td>{p.presentationDefinition?.name||p.presentationDefinition?.input_descriptors?.map(d=>d.name||d.id).filter(Boolean).join(', ')||'—'}<div>{p.presentationDefinition?.purpose}</div></td><td>{p.state||'—'}</td><td>{p.lastUpdateTimeStamp?new Date(p.lastUpdateTimeStamp).toLocaleString():'—'}</td><td><Button size="sm" onClick={()=>{setDraft(undefined);setEntry(p);}}>{tr('Öffnen','Open')}</Button></td></tr>)}
      {drafts.map(d=><tr key={d.link}><td style={{overflowWrap:'anywhere'}}>{d.client}</td><td>{tr('Externe Anfrage','External request')}</td><td>{tr('Lokaler Entwurf','Local draft')}</td><td>—</td><td><Button size="sm" onClick={()=>{setEntry(undefined);setDraft(d);}}>{tr('Öffnen','Open')}</Button></td></tr>)}
      {!drafts.length&&!(Array.isArray(data)&&data.length)&&<tr><td colSpan={5}>{tr('Keine Anfragen vorhanden','No requests')}</td></tr>}
    </tbody></Table>}
    <Modal show={importOpen} onHide={()=>setImportOpen(false)} centered><Modal.Header closeButton><Modal.Title>{tr('Anfrage hinzufügen','Add request')}</Modal.Title></Modal.Header><Modal.Body><Form onSubmit={e=>{e.preventDefault();try{const request=incoming(link);if(request.kind!=='presentation')throw new Error();setImportOpen(false);setLink('');window.dispatchEvent(new CustomEvent('wallet-import',{detail:request.link}));}catch{setError(tr('Ungültiger Präsentationslink','Invalid presentation link'));}}}><Form.Label>{tr('Anfrage-Link','Request link')}</Form.Label><Form.Control value={link} onChange={e=>setLink(e.target.value)} placeholder="openid4vp://…" required/>{error&&<Alert variant="danger" className="mt-2">{error}</Alert>}<Button className="mt-3" type="submit">{tr('Weiter','Continue')}</Button></Form></Modal.Body></Modal>
    <Modal show={!!entry||!!draft} onHide={()=>{setEntry(undefined);setDraft(undefined);}} size="lg" centered scrollable><Modal.Header closeButton><Modal.Title>{entry?.presentationDefinition?.name||tr('Präsentationsanfrage','Presentation request')}</Modal.Title></Modal.Header><Modal.Body>
      <p>{tr('Anfragender','Requester')}: {entry?.clientId||entry?.responseUri||draft?.client||'—'}</p><p>{entry?.presentationDefinition?.purpose}</p>
      <Alert variant="info">{tr('Vorschau: Die serverseitige Prüfung und Freigabe sind noch nicht angebunden. Es werden keine Daten übermittelt.','Preview: server-side validation and sharing are not connected. No data is sent.')}</Alert>
      {loading&&<p>{tr('Nachweise werden geladen…','Loading credentials…')}</p>}{loadError&&<Alert variant="warning">{tr('Nicht alle Nachweise konnten geladen werden.','Some credentials could not be loaded.')}</Alert>}
      {!loading&&!descriptors.length&&<p>{tr('Keine auswertbaren Anforderungen verfügbar.','No evaluable requirements available.')}</p>}
      {!loading&&descriptors.map((d,i)=>{const key=String(i);const matches=candidates(d);return <section key={key} className="mb-4"><h3 className="h5">{d.name||d.id||`${tr('Anforderung','Requirement')} ${i+1}`}</h3><p>{d.purpose}</p><small>{tr('Vorläufige Kandidaten (keine validierten Treffer)','Preliminary candidates (not validated matches)')}</small>{!matches.length&&<p>{tr('Keine Kandidaten gefunden','No candidates found')}</p>}{matches.map(c=><div key={c.id} className="my-2"><Form.Check type="radio" name={`descriptor-${key}`} id={`descriptor-${key}-${c.id}`} label={c.type||c.id} checked={selected[key]===c.id} onChange={()=>setSelected(s=>({...s,[key]:c.id}))}/>{selected[key]===c.id&&<CredentialCard credential={c}/>}</div>)}</section>;})}
      <details><summary>{tr('Technische Details','Technical details')}</summary><small style={{overflowWrap:'anywhere'}}>{entry?.requestId||entry?.id||draft?.link}</small></details>
    </Modal.Body><Modal.Footer>{draft&&<Button variant="outline-danger" onClick={()=>remove(draft.link)}>{tr('Entwurf entfernen','Remove draft')}</Button>}<Button variant="secondary" onClick={()=>{setEntry(undefined);setDraft(undefined);}}>{tr('Schließen','Close')}</Button><Button disabled>{tr('Freigeben','Share')}</Button></Modal.Footer></Modal>
  </Container>;
}
