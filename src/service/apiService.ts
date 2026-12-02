import { AppContext } from '@/store/AppContextProvider';
import { useQuery } from '@tanstack/react-query';
import { useContext, useEffect } from 'react';

interface IApiData<T> {
  data: T | undefined;
  isLoading: boolean;
  error: Error | null;
}

export const genericFetch = async <T>(url: string, config?: RequestInit): Promise<T> => {
  try {
    const headers = new Headers(config?.headers);
    if (typeof config?.body === 'string' && !headers.has('Content-Type'))
      headers.set('Content-Type', 'application/json');
    const response = await fetch(url, { ...config, headers });

    if (!response.ok) {
      throw new Error(`Request failed with status: ${response.status}`);
    }

    const body = await response.text();
    const data = (body ? JSON.parse(body) : undefined) as T;

    return data;
  } catch (error) {
    throw new Error(String(error));
  }
};

export const useApiData = <T>(queryKey: string, url: string, config?: RequestInit): IApiData<T> => {
  const { setError } = useContext(AppContext);

  const useGenericFetch = async (): Promise<T> => {
    return await genericFetch<T>(url, config);
  };

  const { data, isLoading, error } = useQuery({
    queryKey: [queryKey],
    queryFn: useGenericFetch,
  });

  useEffect(() => {
    if (error) {
      setError(error);
    }
  }, [error, setError]);

  return { data, isLoading, error };
};
