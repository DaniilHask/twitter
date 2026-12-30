type ErrorResponseShape = {
  response?: {
    data?: {
      message?: string;
      errors?: Array<{ message?: string }>;
    };
  };
};

function hasResponseData(err: unknown): err is ErrorResponseShape {
  return typeof err === 'object' && err !== null && 'response' in err;
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (hasResponseData(err)) {
    const data = err.response?.data;
    return data?.errors?.[0]?.message || data?.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}