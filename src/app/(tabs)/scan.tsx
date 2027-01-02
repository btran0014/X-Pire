import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { Icon, type IconName } from '@/components/icon';
import { Notice } from '@/components/message';
import { DoorHeader, Section, SheetScreen } from '@/components/screen';
import { AppText } from '@/components/text';
import { Space } from '@/constants/theme';
import { parseReceipt } from '@/features/scan/api';
import { PermissionDeniedError, pickReceiptPhoto, shrinkForUpload } from '@/features/scan/image';
import { scanKey } from '@/features/scan/review';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import type { IsoDate } from '@/lib/dates';
import { FunctionError } from '@/lib/functions';

type Status =
  | { step: 'idle' }
  | { step: 'working'; label: string }
  | { step: 'error'; message: string }
  | { step: 'empty'; message: string };

const TIPS: { icon: IconName; text: string }[] = [
  { icon: 'lightbulb-on-outline', text: 'Lay the receipt flat, in good light.' },
  { icon: 'crop-free', text: 'Fit all the item lines in the frame.' },
  { icon: 'content-cut', text: 'Long receipt? Scan it in two parts.' },
];

export default function ScanScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  // Today until the user picks another day. This tab stays open for days at a time, so the
  // default has to move on with the date.
  const today = useToday();
  const [pickedDate, setPickedDate] = useState<IsoDate | null>(null);
  const purchasedOn = pickedDate ?? today;
  const [status, setStatus] = useState<Status>({ step: 'idle' });
  const busy = status.step === 'working';

  const scan = async (source: 'camera' | 'library') => {
    try {
      const photo = await pickReceiptPhoto(source);
      if (!photo) return; // cancelled
      setStatus({ step: 'working', label: 'Preparing photo…' });
      const image = await shrinkForUpload(photo);
      setStatus({ step: 'working', label: 'Reading receipt…' });
      const result = await parseReceipt(image, purchasedOn);

      if (result.items.length === 0) {
        setStatus({
          step: 'empty',
          message: result.isReceipt
            ? 'No food or drink found on this receipt.'
            : "That doesn't look like a grocery receipt. Try a clearer, flatter photo.",
        });
        return;
      }
      queryClient.setQueryData(scanKey(result.receiptId), result);
      setStatus({ step: 'idle' });
      router.push({ pathname: '/scan/review', params: { receiptId: result.receiptId } });
    } catch (error) {
      const message =
        error instanceof PermissionDeniedError || error instanceof FunctionError
          ? error.message
          : 'Something went wrong. Try again.';
      setStatus({ step: 'error', message });
    }
  };

  return (
    <SheetScreen
      header={<DoorHeader title="Scan" />}
      door={
        <AppText color="onDoor">
          Photograph a grocery receipt. Its foods come back with suggested use-by dates to check.
        </AppText>
      }>
      <DateField label="Bought on" value={purchasedOn} onChange={setPickedDate} />

      <View style={styles.group}>
        <Button
          label="Take photo"
          icon="camera-outline"
          disabled={busy}
          onPress={() => void scan('camera')}
        />
        <Button
          label="Choose from photos"
          icon="image-outline"
          variant="secondary"
          disabled={busy}
          onPress={() => void scan('library')}
        />
        {status.step === 'working' ? <Notice tone="busy">{status.label}</Notice> : null}
        {status.step === 'error' ? <Notice tone="danger">{status.message}</Notice> : null}
        {status.step === 'empty' ? <Notice>{status.message}</Notice> : null}
      </View>

      <Section title="For a good scan">
        {TIPS.map((tip) => (
          <View key={tip.icon} style={styles.tip}>
            <Icon name={tip.icon} size={24} color={theme.text} />
            <AppText style={styles.tipText}>{tip.text}</AppText>
          </View>
        ))}
      </Section>

      <AppText variant="detail" color="textSecondary">
        The photo is sent to Google Gemini to read it and is not stored.
      </AppText>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Space.m,
  },
  tip: {
    flexDirection: 'row',
    gap: Space.m,
  },
  tipText: {
    flex: 1,
  },
});
