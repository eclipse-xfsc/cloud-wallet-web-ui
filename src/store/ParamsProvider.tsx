import { getRuntimeApiConfig } from '@/service/runtimeApiConfig';
import { genericFetch } from '@/service/apiService';
import { type VerifiableCredentials } from '@/service/types';
import { useKeycloak } from '@react-keycloak/web';
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { toast } from 'react-toastify';
import { useLocalStorage } from 'usehooks-ts';

interface UrlParams {
  presentation: string;
}


const ParamsProvider = ({ children }: { children: React.ReactNode }): JSX.Element => {
  const locale = useLocale();
  const router = useRouter();
  const { keycloak } = useKeycloak();
  const [urlParams] = useLocalStorage<UrlParams | null>('urlParams', null);

  useEffect(() => {
    if (urlParams) {
      presentationSelection(urlParams.presentation).catch(() => {
        toast.error('Failed to fetch presentation');
      });

      router.push(`/${locale}/wallet/selection`);
    }

  }, [urlParams]);

  const presentationSelection = async (presentationId: string): Promise<VerifiableCredentials[]> => {
    return await genericFetch(`${getRuntimeApiConfig().apiUrl}/presentations/selection/${presentationId}`, {
      headers: {
        Authorization: `Bearer ${keycloak.token}`,
      },
    });
  };

  return <>{children}</>;
};

export default ParamsProvider;
