/* eslint-disable */
'use client';
import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';
import { useApiData } from '@/service/apiService';
import { useKeycloak } from '@react-keycloak/web';
import { useLocale } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button, Container, Form, Table, Alert } from 'react-bootstrap';
import { draftKey, presentationDraftEvent } from '@/components/wallet-ui/IncomingRequests';
import type { Incoming } from '@/service/credentials/incoming';
interface Entry {id:string; requestId?:string; clientId?:string; responseUri?:string; state?:string; lastUpdateTimeStamp?:string; presentationDefinition?:{name?:string;purpose?:string;input_descriptors?:Array<{id?:string;name?:string;purpose?:string}>};}
export default function Presentations(): JSX.Element {
  const {keycloak}=useKeycloak(); const de=useLocale().startsWith('de');
  const {data,isLoading}=useApiData<Entry[]>('presentationList',`${getRuntimeApiConfig().apiUrl}/presentations`,{headers:{Authorization:`Bearer ${keycloak.token}`},method:'GET'});
  const [link,setLink]=useState(''); const [drafts,setDrafts]=useState<Incoming[]>([]);
  useEffect(()=>{const load=()=>{try{setDrafts(keycloak.subject?JSON.parse(sessionStorage.getItem(draftKey(keycloak.subject))??'[]'):[]);}catch{setDrafts([]);}};load();window.addEventListener(presentationDraftEvent,load);return()=>window.removeEventListener(presentationDraftEvent,load);},[keycloak.subject]);
  function remove(link:string):void {if(!keycloak.subject)return;const next=drafts.filter(d=>d.link!==link);sessionStorage.setItem(draftKey(keycloak.subject),JSON.stringify(next));setDrafts(next);}
  return <Container fluid><h1>{de?'Präsentationsanfragen':'Presentation requests'}</h1>
    <Form className="d-flex gap-2 my-3" onSubmit={e=>{e.preventDefault();window.dispatchEvent(new CustomEvent('wallet-import',{detail:link}));setLink('');}}><Form.Control aria-label={de?'Anfrage-Link':'Request link'} placeholder="openid4vp://…" value={link} onChange={e=>setLink(e.target.value)} required/><Button type="submit">{de?'Hinzufügen':'Add'}</Button></Form>
    {drafts.length>0 && <><h2 className="h5">{de?'Lokale Entwürfe':'Local drafts'}</h2><Alert variant="info">{de?'Noch nicht beim Verification Service registriert.':'Not registered with the verification service yet.'}</Alert>{drafts.map(d=><div key={d.link} className="border rounded p-3 mb-2"><strong style={{overflowWrap:'anywhere'}}>{d.client}</strong><details><summary>{de?'Anfrage anzeigen':'View request'}</summary><p style={{overflowWrap:'anywhere'}}>{d.link}</p></details><Button size="sm" variant="outline-secondary" onClick={()=>remove(d.link)}>{de?'Entfernen':'Remove'}</Button></div>)}</>}
    <h2 className="h5 mt-4">{de?'Server-Anfragen':'Server requests'}</h2>{isLoading?<p>{de?'Lädt…':'Loading…'}</p>:<Table responsive><thead><tr><th>{de?'Anfragender':'Requester'}</th><th>{de?'Nachweise / Zweck':'Credentials / purpose'}</th><th>Status</th><th>{de?'Aktualisiert':'Updated'}</th></tr></thead><tbody>{(Array.isArray(data)?data:[]).map((p,i)=><tr key={p.id??i}><td style={{overflowWrap:'anywhere'}}>{p.clientId||p.responseUri||'—'}</td><td>{p.presentationDefinition?.name||p.presentationDefinition?.input_descriptors?.map(d=>d.name||d.id).filter(Boolean).join(', ')||'—'}<div>{p.presentationDefinition?.purpose}</div><details><summary>{de?'Technische Details':'Technical details'}</summary><small style={{overflowWrap:'anywhere'}}>{p.requestId||p.id}</small></details></td><td>{p.state||'—'}</td><td>{p.lastUpdateTimeStamp?new Date(p.lastUpdateTimeStamp).toLocaleString(): '—'}</td></tr>)}</tbody></Table>}
  </Container>;
}
