import { Button } from '@/components/button';
import { FieldRow } from '@/components/field';
import { Message, Notice } from '@/components/message';
import { Section, SheetScreen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { AppText } from '@/components/text';
import { usePreferences, useChangePreferences } from '@/features/assistant/hooks';
import { COMMON_ALLERGIES, COMMON_DIETS } from '@/features/assistant/logic';
import { PickMany } from '@/features/assistant/pick-many';
import { ASSISTANT_NAME } from '@/features/assistant/types';
import { describeError } from '@/lib/errors';

export default function PreferencesScreen() {
  const saved = usePreferences();
  const { change, error } = useChangePreferences();

  if (saved.isPending) return <Message busyLabel="Loading your allergies and diet" />;
  // Never shown as empty when they couldn't be read: that would look like "no allergies".
  if (!saved.data) {
    return (
      <Message
        title="Couldn't load your allergies and diet"
        body={describeError(saved.error, 'Try again in a minute.')}>
        <Button label="Try again" onPress={() => void saved.refetch()} />
      </Message>
    );
  }

  const preferences = saved.data;

  return (
    <SheetScreen
      door={
        <AppText color="onDoor">
          {ASSISTANT_NAME} is told to leave these out of every idea. Changes are saved as you make
          them.
        </AppText>
      }>
      {error ? (
        <Notice tone="danger">
          {describeError(error, "That wasn't saved. Please change it again.")}
        </Notice>
      ) : null}
      <Section title="Allergies">
        <PickMany
          common={COMMON_ALLERGIES}
          value={preferences.allergies}
          onChange={(update) => change((old) => ({ allergies: update(old.allergies) }))}
          typeLabel="Another allergy"
          placeholder="Another allergy"
        />
      </Section>
      <Section title="Diet">
        <PickMany
          common={COMMON_DIETS}
          value={preferences.diet}
          onChange={(update) => change((old) => ({ diet: update(old.diet) }))}
          typeLabel="Another diet"
          placeholder="Another diet"
        />
      </Section>
      <Section title="Foods you don't like">
        <PickMany
          common={[]}
          value={preferences.dislikes}
          onChange={(update) => change((old) => ({ dislikes: update(old.dislikes) }))}
          typeLabel="A food you don't like"
          placeholder="Olives, liver…"
        />
      </Section>
      <FieldRow label="People you cook for">
        <Stepper
          label="People"
          value={preferences.servings}
          min={1}
          max={12}
          onChange={(servings) => change(() => ({ servings }))}
        />
      </FieldRow>
      <AppText variant="detail" color="textSecondary">
        An AI can miss an ingredient. With an allergy, always read the label.
      </AppText>
    </SheetScreen>
  );
}
