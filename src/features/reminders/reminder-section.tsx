import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Field, FieldRow } from '@/components/field';
import { Notice } from '@/components/message';
import { Section } from '@/components/screen';
import { Segments } from '@/components/segments';
import { AppText } from '@/components/text';
import { TimeField } from '@/components/time-field';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { DAYS_BEFORE_OPTIONS } from './plan';
import { reminderStatusKey } from './reminder-sync';
import {
  countScheduled,
  getPermissionState,
  remindersSupported,
  requestPermission,
  sendTestNotification,
  type PermissionState,
} from './scheduler';
import { useReminderSettings, useSaveReminderSettings } from './settings';

type Status = { scheduled: number; permission: PermissionState };

const daysLabel = (d: number) => (d === 0 ? 'Day of' : d === 1 ? '1 day' : `${d} days`);

/** Settings: whether, when and how early to be reminded. */
export function ReminderSection() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const settings = useReminderSettings();
  const save = useSaveReminderSettings();
  const [testSent, setTestSent] = useState(false);

  const status = useQuery<Status>({
    queryKey: reminderStatusKey,
    queryFn: async () => ({
      scheduled: await countScheduled(),
      permission: await getPermissionState(),
    }),
    enabled: remindersSupported,
  });

  if (!remindersSupported) {
    return (
      <Section title="Reminders">
        <AppText>
          Expiry reminders work in the phone app. They aren&apos;t available in the web preview.
        </AppText>
      </Section>
    );
  }
  if (!settings.data) return null;
  const current = settings.data;
  const update = (changes: Partial<typeof current>) => save.mutate({ ...current, ...changes });

  const permission = status.data?.permission;
  const askPermission = async () => {
    const result = await requestPermission();
    if (result === 'denied') await Linking.openSettings();
    void queryClient.invalidateQueries({ queryKey: reminderStatusKey });
  };

  return (
    <Section title="Reminders">
      <FieldRow label="Remind me before food expires">
        <Switch
          value={current.enabled}
          onValueChange={(enabled) => update({ enabled })}
          trackColor={{ true: theme.rimFresh, false: theme.outline }}
          ios_backgroundColor={theme.outline}
          thumbColor={theme.dish}
          accessibilityLabel="Expiry reminders"
        />
      </FieldRow>

      {current.enabled ? (
        <View style={styles.settings}>
          <TimeField
            label="Time of day"
            hour={current.hour}
            minute={current.minute}
            onChange={(hour, minute) => update({ hour, minute })}
          />
          <Field
            label="How early"
            hint={
              current.daysBefore === 0
                ? 'You’ll get one reminder, on the day each item expires.'
                : `You’ll get a reminder ${daysLabel(current.daysBefore).toLowerCase()} before, and again on the day.`
            }>
            <Segments
              label="How early"
              options={DAYS_BEFORE_OPTIONS.map((d) => ({ value: d, label: daysLabel(d) }))}
              value={current.daysBefore}
              onChange={(daysBefore) => update({ daysBefore })}
            />
          </Field>

          {permission && permission !== 'granted' ? (
            <>
              <Notice announce={false}>
                {permission === 'denied'
                  ? 'Notifications are turned off for this app in your phone’s settings.'
                  : 'X-Pire needs permission to send notifications.'}
              </Notice>
              <Button
                label={permission === 'denied' ? 'Open phone settings' : 'Allow notifications'}
                icon="bell-outline"
                onPress={() => void askPermission()}
              />
            </>
          ) : null}

          {permission === 'granted' ? (
            <AppText variant="detail" color="textSecondary">
              {status.data?.scheduled
                ? `${status.data.scheduled} upcoming reminder${status.data.scheduled === 1 ? '' : 's'} scheduled.`
                : 'No reminders due yet. Add items to get reminders.'}
            </AppText>
          ) : null}

          <Button
            label={testSent ? 'Test sent: check in 10 seconds' : 'Send a test notification'}
            variant="secondary"
            disabled={permission !== 'granted' || testSent}
            onPress={() => {
              void sendTestNotification().then(() => {
                setTestSent(true);
                setTimeout(() => setTestSent(false), 12_000);
              });
            }}
          />
        </View>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  settings: {
    gap: Space.l,
  },
});
