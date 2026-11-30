import axios, { type AxiosError } from 'axios';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const apiClient = axios.create({
  baseURL: configuredBaseUrl && configuredBaseUrl.length > 0 ? configuredBaseUrl : '/api',
  timeout: 45000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !error.config?.url?.includes('/auth/login')
    ) {
      window.dispatchEvent(new Event('marketmind:auth-expired'));
    }
    return Promise.reject(error);
  },
);

export function extractApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ error?: { message?: string } }>;
    const serverMessage = axiosError.response?.data?.error?.message;
    if (serverMessage) {
      return serverMessage;
    }
    if (axiosError.code === 'ERR_NETWORK') {
      return 'Backend API is unreachable. Ensure the MarketMind server is running on port 5000.';
    }
    return axiosError.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred while communicating with the server.';
}
