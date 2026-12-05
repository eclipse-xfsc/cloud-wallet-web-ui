/* eslint-disable */
'use client';
import { useEffect, useState } from 'react';
import { useKeycloak } from '@react-keycloak/web';
import { useLocale } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { Button, Modal, Form, Alert } from 'react-bootstrap';
import { incoming, redirectInput, type Incoming } from '@/service/credentials/incoming';
import { parseCredentialOffer } from '@/service/credentials/credentialOffer';
import { genericFetch } from '@/service/apiService';
import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';
export default function IncomingRequests(): JSX.Element {
  const {keycloak} = useKeycloak(); const de = useLocale().startsWith('de');
  const query = useQueryClient(); const path = usePathname(); const router = useRouter(); const locale = useLocale();
  const [pending,setPending] = useState<Incoming>(); const [error,setError] = useState(''); const [busy,setBusy] = useState(false);
  useEffect(() => {
    const link = redirectInput(window.location.href); if (!link) return;
    try { setPending(incoming(link)); setError(''); } catch { setError(de?'Ungültiger Anfrage-Link.':'Invalid request link.'); }
    const u = new URL(window.location.href);
    for (const k of ['uri','credential_offer','credential_offer_uri','client_id','request_uri','request','presentation_definition','dcql_query','nonce','state','response_uri','response_type','response_mode','redirect_uri','client_metadata','scope']) u.searchParams.delete(k);
    window.history.replaceState(window.history.state,'',u.pathname+u.search+u.hash);
    try { const target = `/${locale}/wallet/${incoming(link).kind === 'offer' ? 'offering' : 'presentations'}`; if (path !== target) router.replace(target); } catch { /* invalid link already reported */ }
  },[path]);
  useEffect(() => {
    const handler = (e: Event) => { try { setPending(incoming((e as CustomEvent<string>).detail)); setError(''); } catch { setError(de?'Ungültiger Anfrage-Link.':'Invalid request link.'); } };
    window.addEventListener('wallet-import',handler); return () => window.removeEventListener('wallet-import',handler);
  },[de]);
  async function confirm(): Promise<void> {
    if (!pending || !keycloak.token || !keycloak.subject) return;
    setBusy(true); setError('');
    try {
      if (pending.kind === 'offer') {
        await genericFetch(`${getRuntimeApiConfig().apiUrl}/offers`, {method:'PUT',headers:{Authorization:`Bearer ${keycloak.token}`},body:JSON.stringify(parseCredentialOffer(pending.link))});
        await query.invalidateQueries({queryKey:['offeringList']});
      } else {
        await genericFetch(`${getRuntimeApiConfig().apiUrl}/presentations`, {method:'POST',headers:{Authorization:`Bearer ${keycloak.token}`},body:JSON.stringify({url:pending.link,consentMode:'manual',ttl:3600})});
        await query.invalidateQueries({queryKey:['presentationList']});
      }
      setPending(undefined);
    } catch { setError(de?'Import fehlgeschlagen.':'Import failed.'); } finally {setBusy(false);}
  }
  return <>{!pending && error && <Alert variant="warning" dismissible onClose={()=>setError('')}>{error}</Alert>}<Modal show={!!pending} onHide={()=>{if(!busy)setPending(undefined);}} centered><Modal.Header closeButton><Modal.Title>{pending?.kind==='offer'?(de?'Nachweisangebot importieren':'Import credential offer'):(de?'Präsentationsanfrage importieren':'Import presentation request')}</Modal.Title></Modal.Header><Modal.Body>
    <p>{de?'Möchtest du diese Anfrage übernehmen? Es werden keine Nachweise freigegeben.':'Import this request? No credentials will be shared.'}</p>
    {pending?.client && <p style={{overflowWrap:'anywhere'}}>{de?'Anfragender (unbestätigt)':'Requester (unverified)'}: {pending.client}</p>}
    <Form.Control as="textarea" rows={3} readOnly value={pending?.link ?? ''}/>
    {error && <Alert variant="danger">{error}</Alert>}
  </Modal.Body><Modal.Footer><Button variant="secondary" disabled={busy} onClick={()=>setPending(undefined)}>{de?'Abbrechen':'Cancel'}</Button><Button disabled={busy} onClick={()=>void confirm()}>{de?'Übernehmen':'Import'}</Button></Modal.Footer></Modal></>;
}
