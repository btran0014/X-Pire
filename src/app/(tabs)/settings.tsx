import Constants from 'expo-constants';
import { router } from 'expo-router';

import { OffCredit } from '@/components/off-credit';
import { Row } from '@/components/row';
import { DoorHeader, Section, SheetScreen } from '@/components/screen';
import { AppText } from '@/components/text';
import { AccountSection } from '@/features/account/account-section';
import { usePreferences } from '@/features/assistant/hooks';
import { preferencesSummary } from '@/features/assistant/logic';
import { ASSISTANT_NAME } from '@/features/assistant/types';
import { ReminderSection } from '@/features/reminders/reminder-section';
import { useAuth } from '@/providers/auth-provider';

export default function SettingsScreen() {
  const version = Constants.expoConfig?.version ?? 'dev';
  const preferences = usePreferences();
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.session.user : null;

  return (
    <SheetScreen header={<DoorHeader title="Settings" />}>
      <AccountSection />
      <ReminderSection />
      <Section title={ASSISTANT_NAME}>
        <Row
          title="Allergies and diet"
          detail={preferences.isError ? "Couldn't load them" : preferencesSummary(preferences.data)}
          icon="food-off-outline"
          last
          onPress={() => router.push('/assistant/preferences')}
        />
      </Section>
      <Section title="Data sources">
        <AppText>
          Shelf-life estimates: USDA FSIS FoodKeeper (public domain). Receipt reading and{' '}
          {ASSISTANT_NAME}: Google Gemini.
        </AppText>
        <OffCredit label="Product data and photos: Open Food Facts, under the Open Database License (ODbL); photos CC BY-SA." />
        <AppText variant="detail" color="textSecondary">
          X-Pire {version}
          {user ? ` · user ${user.id.slice(0, 8)}` : ''}
        </AppText>
      </Section>
    </SheetScreen>
  );
}
