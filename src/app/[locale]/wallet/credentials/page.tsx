'use client';
import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';

import CredentialColumn from '@/components/credential-column/CredentialColumn';
import Divider from '@/components/divider/Divider';
import LoadingSpinner from '@/components/loading-spinner/LoadingSpinner';
import NoData from '@/components/no-data/NoData';
import SearchButton from '@/components/search-button/SearchButton';
import { useApiData } from '@/service/apiService';
import type { CredentialData, VerifiableCredentials } from '@/service/types';
import { AppContext } from '@/store/AppContextProvider';
import { useKeycloak } from '@react-keycloak/web';
import { digest } from '@sd-jwt/crypto-nodejs';
import { decodeSdJwt } from '@sd-jwt/decode';
import { useTranslations } from 'next-intl';
import { useContext, useEffect, useState } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import css from './wallet.module.scss';

const Wallet = (): JSX.Element => {
  const { keycloak } = useKeycloak();
  const { data, isLoading } = useApiData<{ credentials: Record<string, string> }>(
    'credentialList',
    `${getRuntimeApiConfig().apiUrl}/credentials`,
    {
      headers: { Authorization: `Bearer ${keycloak.token}` },
      body: JSON.stringify({}),
      method: 'POST',
    }
  );
  const { setError } = useContext(AppContext);
  const t = useTranslations('CredentialsOverview');
  const [filteredCredentials, setFilteredCredentials] = useState<VerifiableCredentials[]>([]);

  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!data) return;
    Promise.all(
      Object.entries(data.credentials ?? {}).map(async ([id, raw]) => {
        let credential: CredentialData;
        if (raw.trim().startsWith('{')) {
          credential = JSON.parse(raw) as CredentialData;
        } else {
          const decoded = await decodeSdJwt(raw, digest);
          credential = {
            vct: decoded.jwt.payload.vct as string,
            issuer: decoded.jwt.payload.iss as string,
            credentialSubject: decoded.jwt.payload as Record<string, string>,
          };
        }
        return { description: { id }, credentials: { [id]: credential } };
      })
    )
      .then(setFilteredCredentials)
      .catch(setError);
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

    return visibleCredentials.map((credential, i) => (
      <CredentialColumn
        key={credential?.description?.id ?? i}
        credential={credential}
      />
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

      <div className={css['cards-container']}>{renderCredentials()}</div>
    </Container>
  );
};

export default Wallet;
