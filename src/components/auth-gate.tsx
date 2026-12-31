import type { ReactNode } from 'react';

import { useAuth } from '@/providers/auth-provider';

import { Button } from './button';
import { Message } from './message';

/** Renders children only once there is a signed-in user; otherwise a spinner or an error with retry. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { state, retry } = useAuth();

  if (state.status === 'signedIn') return children;
  if (state.status === 'loading') return <Message mark busyLabel="Signing in" />;
  return (
    <Message mark title="Something went wrong" body={state.message}>
      <Button label="Try again" onPress={retry} />
    </Message>
  );
}
