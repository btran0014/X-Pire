import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Field, Input } from '@/components/field';
import { Notice } from '@/components/message';
import { Row } from '@/components/row';
import { Section } from '@/components/screen';
import { AppText } from '@/components/text';
import { Space } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

import { itemKeys } from '../items/hooks';
import {
  AccountError,
  cleanCode,
  confirmLinkCode,
  confirmSignInCode,
  isValidCode,
  isValidEmail,
  sendLinkCode,
  sendSignInCode,
  signOut,
} from './account';
import { exportItemsCsv } from './export';

type Flow = 'save' | 'signIn';
type Step = { flow: Flow; stage: 'email' | 'code'; email: string };

/** Settings: the guest or email account, and what can be done with its data. */
export function AccountSection() {
  const queryClient = useQueryClient();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.session.user : null;
  const isGuest = !!user?.is_anonymous;

  const [step, setStep] = useState<Step | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: ({ flow, address }: { flow: Flow; address: string }) =>
      flow === 'save' ? sendLinkCode(address) : sendSignInCode(address),
    onSuccess: (_d, { flow, address }) => {
      verify.reset(); // a new code: "that code is wrong" no longer applies
      setStep({ flow, stage: 'code', email: address });
      setCode('');
    },
  });
  const verify = useMutation({
    mutationFn: ({ flow, address, token }: { flow: Flow; address: string; token: string }) =>
      flow === 'save' ? confirmLinkCode(address, token) : confirmSignInCode(address, token),
    onSuccess: (_d, { flow }) => {
      setStep(null);
      setMessage(flow === 'save' ? 'Saved. Your data is now in your email account.' : null);
      void queryClient.invalidateQueries({ queryKey: itemKeys.active });
    },
  });
  const exporter = useMutation({ mutationFn: exportItemsCsv });
  const remover = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) throw new AccountError('Could not delete your data. Try again.');
      await supabase.auth.signOut({ scope: 'local' });
    },
  });

  const error = send.error ?? verify.error ?? exporter.error ?? remover.error;
  const busy = send.isPending || verify.isPending || remover.isPending;

  const cancel = () => {
    send.reset();
    verify.reset();
    setStep(null);
  };

  const start = async (flow: Flow) => {
    setMessage(null);
    send.reset();
    verify.reset();
    if (flow === 'signIn' && isGuest) {
      const ok = await confirm(
        'Sign in to another account?',
        'Items on this guest account stay with the guest and won’t be moved. To keep them, use “Save my data” instead.',
        'Continue',
      );
      if (!ok) return;
    }
    setStep({ flow, stage: 'email', email: '' });
  };

  const onSignOut = async () => {
    const ok = await confirm(
      'Sign out?',
      'Your items stay in your account. This phone will start a new empty guest account until you sign in again.',
      'Sign out',
    );
    if (ok) await signOut().catch((e: Error) => setMessage(e.message));
  };

  const onDelete = async () => {
    const ok = await confirm(
      'Delete all your data?',
      'This permanently deletes your account and every item, on all devices. It can’t be undone. Export a CSV first if you want a copy.',
      'Delete everything',
    );
    if (ok) remover.mutate();
  };

  return (
    <Section title={isGuest ? 'Guest account' : 'Account'}>
      <AppText>
        {isGuest
          ? 'Your items are saved to a guest account on this phone. If you uninstall the app or clear Expo Go’s data, they can’t be recovered. Save them to your email to keep them and use them on other phones.'
          : `Signed in as ${user?.email ?? 'your account'}.`}
      </AppText>

      {step?.stage === 'email' ? (
        <View style={styles.form}>
          <Field label="Email address">
            <Input
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              accessibilityLabel="Email address"
            />
          </Field>
          <Button
            label="Email me a code"
            loading={send.isPending}
            disabled={!isValidEmail(email)}
            onPress={() => send.mutate({ flow: step.flow, address: email.trim() })}
          />
          <Button label="Cancel" variant="secondary" onPress={cancel} />
        </View>
      ) : null}

      {step?.stage === 'code' ? (
        <View style={styles.form}>
          <Field
            label="Code from the email"
            hint={`We emailed it to ${step.email}. Check spam if it doesn’t arrive.`}>
            <Input
              value={code}
              onChangeText={(t) => setCode(cleanCode(t))}
              placeholder="12345678"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={10}
              accessibilityLabel="Code from the email"
              invalid={verify.isError}
              style={styles.code}
            />
          </Field>
          <Button
            label={step.flow === 'save' ? 'Save my data' : 'Sign in'}
            loading={verify.isPending}
            disabled={!isValidCode(code)}
            onPress={() => verify.mutate({ flow: step.flow, address: step.email, token: code })}
          />
          <Button
            label="Send a new code"
            variant="secondary"
            disabled={send.isPending}
            onPress={() => send.mutate({ flow: step.flow, address: step.email })}
          />
          <Button label="Cancel" variant="secondary" onPress={cancel} />
        </View>
      ) : null}

      {error ? <Notice tone="danger">{error.message}</Notice> : null}
      {message ? <Notice>{message}</Notice> : null}

      {!step ? (
        <View>
          {isGuest ? (
            <>
              <Button
                label="Save my data to an email"
                icon="email-outline"
                onPress={() => void start('save')}
              />
              <Row
                title="Sign in to an existing account"
                icon="login"
                onPress={() => void start('signIn')}
              />
            </>
          ) : (
            <Row title="Sign out" icon="logout" onPress={() => void onSignOut()} />
          )}
          <Row
            title="Export my items (CSV)"
            icon="download-outline"
            detail={
              exporter.isSuccess
                ? `Exported ${exporter.data} item${exporter.data === 1 ? '' : 's'}.`
                : null
            }
            busy={exporter.isPending}
            onPress={() => exporter.mutate()}
          />
          <Row
            title="Delete my data"
            icon="delete-outline"
            danger
            last
            disabled={busy && !remover.isPending}
            busy={remover.isPending}
            onPress={() => void onDelete()}
          />
        </View>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Space.m,
  },
  code: {
    letterSpacing: 4,
    fontVariant: ['tabular-nums'],
  },
});
