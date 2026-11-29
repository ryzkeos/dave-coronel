import { ApiRequestError } from '@/services/api';
import { Button } from './button';
import { EmptyState } from './empty_state';

export function ErrorState({ error, on_retry }: { error: ApiRequestError | null; on_retry?: () => void }) {
  const offline = error?.status === 0;
  return (
    <EmptyState
      icon="alert"
      tone="error"
      title={offline ? 'Cannot Reach The Server' : 'Could Not Load This Page'}
      body={error?.message ?? 'Something went wrong. Please try again.'}
      action={on_retry ? <Button variant="primary" icon="refresh" onClick={on_retry}>Retry</Button> : undefined}
    />
  );
}
