/* eslint-disable prettier/prettier */
'use client';
import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';

import CredentialCard from '@/components/credentials/CredentialCard';
import { decode } from '@/service/credentials/decoder';
import type { Credential } from '@/service/credentials/decoder';
import Divider from '@/components/divider/Divider';
import LoadingSpinner from '@/components/loading-spinner/LoadingSpinner';
import NoData from '@/components/no-data/NoData';
import SearchButton from '@/components/search-button/SearchButton';
import { useApiData } from '@/service/apiService';
import { useKeycloak } from '@react-keycloak/web';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import css from './wallet.module.scss';

const Wallet = (): JSX.Element => {
  const { keycloak } = useKeycloak();
  const { data, isLoading } = useApiData<{ credentials: Record<string, string> }> (
    'credentialList',
    `${getRuntimeApiConfig().apiUrl}/credentials`,
    {
      headers: { Authorization: `Bearer ${keycloak.token}` },
      body: JSON.stringify({}),
      method: 'POST',
    }
  );
  const t = useTranslations('CredentialsOverview');
  const [filteredCredentials, setFilteredCredentials] = useState<Credential[]>([]);

  const [search, setSearch] = useState('');
  const [failed, setFailed] = useState(0);
  useEffect(() => {
    let active = true;
    if (!data) return;
    void Promise.allSettled(Object.entries(data.credentials ?? {}).map(([id, raw]) => decode(id, raw))).then(results => {
      if (!active) return;
      setFilteredCredentials(results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []));
      setFailed(results.filter(r => r.status === 'rejected').length);
    }).catch(error => {
      if (!active) return;
      console.error('Failed to decode credentials', error);
    });
    return () => { active = false; };
  }, [data]);

  const visibleCredentials = filteredCredentials.filter(credential =>
    JSON.stringify(credential).toLowerCase().includes(search.toLowerCase())
  );

  const renderCredentials = (): JSX.Element | JSX.Element[] | null => {
    if (isLoading) {
      return (
        <div className={`${css['flex-center']}`}>
          <LoadingSpinner />
        </div>
      );
    }

    if (!visibleCredentials.length) {
      return (
        <div className={`${css['flex-center']} w-100`}>
          <NoData />
        </div>
      );
    }

    return visibleCredentials.map(credential => (
      <CredentialCard key={credential.id} credential={credential} />
    ));
  };

  return (
    <Container fluid>
      <Row>
        <Col className={`${css['flex-center']} justify-content-between gap-2 mb-2`}>
          <div className="d-flex gap-2 align-items-center">
            <h1 className="mb-0">{t('title')}</h1>
          </div>
        </Col>
        <Col className={`${css['flex-center']} justify-content-end gap-2`}>
          <SearchButton onSearch={setSearch} />
        </Col>
      </Row>

      <Divider className="my-2" />

      {failed > 0 && <p role="alert">{failed} {t('decodeFailed')}</p>}
      <div className={css['cards-container']}>{renderCredentials()}</div>
    </Container>
  );
};

export default Wallet;
