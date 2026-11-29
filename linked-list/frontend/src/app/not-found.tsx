import { Button } from '@/components/common/button';
import { EmptyState } from '@/components/common/empty_state';

export default function NotFound() {
  return <EmptyState icon="search" title="Page Not Found" body="The page you opened does not exist." action={<Button variant="primary" href="/">Go Home</Button>} />;
}
