import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';
import { genericFetch } from '@/service/apiService';
import type { DefaultConfig } from '@/service/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect } from 'react';
import { Spinner } from 'react-bootstrap';
import { AppContext } from './AppContextProvider';
import { useKeycloak } from '@react-keycloak/web';

interface DiscoveryContextProps {
  children: React.ReactNode;
}

const DiscoveryContext = ({ children }: DiscoveryContextProps): JSX.Element => {
  const { keycloak } = useKeycloak();
  const queryClient = useQueryClient();
  const { isLoading: configIsLoading, error: configError } = useQuery({
    queryKey: ['defaultConfig'],
    queryFn: getDefaultSettings,
  });
  const { setError } = useContext(AppContext);

  useEffect(() => {
    if (configError) void setDefaultSettings();
  }, [configError]);

  async function getDefaultSettings(): Promise<DefaultConfig> {
    return await genericFetch<DefaultConfig>(`${getRuntimeApiConfig().apiUrl}/accounts/configuration/user`, {
      headers: {
        Authorization: `Bearer ${keycloak.token}`,
      },
    });
  }

  async function setDefaultSettings(): Promise<void> {
    await genericFetch(`${getRuntimeApiConfig().apiUrl}/accounts/configuration/user`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${keycloak.token}`,
      },
      body: JSON.stringify({
        language: 'en',
        historyLimit: 10,
      }),
    })
      .then(async () => {
        await queryClient.refetchQueries({ queryKey: ['defaultConfig'] });
      })
      .catch(error => {
        setError(error as Error);
      });
  }

  if (configIsLoading) {
    return (
      <div
        className="position-absolute vw-100 vh-100 z-3 d-flex justify-content-center align-items-center"
        style={{ backgroundColor: '#f8f9fc' }}
      >
        <Spinner
          animation="border"
          variant="primary"
        />
      </div>
    );
  }

  return <>{children}</>;
};

export default DiscoveryContext;
