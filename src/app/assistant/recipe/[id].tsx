import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Message, Notice } from '@/components/message';
import { BottomBar, Section, SheetScreen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { AppText } from '@/components/text';
import { Space } from '@/constants/theme';
import { useMadeRecipe, usePreferences, useRecipe } from '@/features/assistant/hooks';
import { Ingredients } from '@/features/assistant/ingredients';
import { chatDate } from '@/features/assistant/logic';
import { MadeSheet } from '@/features/assistant/made-sheet';
import {
  formatMinutes,
  groupIngredients,
  recipeFacts,
  warningText,
  type SavedRecipe,
} from '@/features/assistant/recipe';
import { useActiveItems } from '@/features/items/hooks';
import type { Item } from '@/features/items/types';
import { useToday } from '@/hooks/use-today';
import { daysUntil } from '@/lib/dates';
import { describeError } from '@/lib/errors';

const close = () => (router.canGoBack() ? router.back() : router.replace('/assistant'));

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const saved = useRecipe(id);

  if (saved.isPending) return <Message busyLabel="Loading recipe" />;
  if (!saved.data) {
    return (
      <Message
        title={saved.isError ? "Couldn't load this recipe" : 'This recipe is gone'}
        body={
          saved.isError
            ? describeError(saved.error, 'Try again in a minute.')
            : 'Recipes are deleted together with their chat.'
        }>
        {saved.isError ? (
          <Button label="Try again" onPress={() => void saved.refetch()} />
        ) : (
          <Button label="Go back" onPress={close} />
        )}
      </Message>
    );
  }
  return <RecipeView key={saved.data.id} saved={saved.data} />;
}

function RecipeView({ saved }: { saved: SavedRecipe }) {
  const { id, recipe, cookedAt } = saved;
  const today = useToday();
  const items = useActiveItems();
  const preferences = usePreferences();
  const made = useMadeRecipe();
  const [servings, setServings] = useState(recipe.servings);
  // The food asked about after cooking. Kept as it was: it leaves the list while this is open.
  const [asking, setAsking] = useState<Item[] | null>(null);

  const groups = groupIngredients(recipe, items.data);
  const food = groups.kitchen.flatMap(({ item }) => (item ? [item] : []));
  const past = food.filter((item) => daysUntil(item.expires_on, today) < 0);
  const hasAllergies = (preferences.data?.allergies.length ?? 0) > 0;

  return (
    <>
      <SheetScreen
        door={
          <View style={styles.door}>
            <AppText variant="title" color="onDoor" accessibilityRole="header">
              {recipe.title}
            </AppText>
            {recipe.summary ? <AppText color="onDoor">{recipe.summary}</AppText> : null}
            <AppText variant="bodyStrong" color="onDoor">
              {recipeFacts(recipe)}
            </AppText>
            {cookedAt ? (
              <AppText color="onDoor">{`Last made: ${chatDate(cookedAt, today)}`}</AppText>
            ) : null}
          </View>
        }
        footer={
          <BottomBar>
            {made.isError ? (
              <Notice tone="danger">
                {describeError(made.error, "That wasn't saved. Please try again.")}
              </Notice>
            ) : null}
            <Button
              label="I made this"
              icon="check"
              loading={made.isPending}
              onPress={() => (food.length > 0 ? setAsking(food) : made.mutate({ id, usedUp: [] }))}
            />
          </BottomBar>
        }>
        {recipe.warnings.length > 0 ? (
          <Notice tone="danger">
            {`${warningText(recipe.warnings)} You said you can't have that.`}
          </Notice>
        ) : null}
        {past.length > 0 ? (
          <Notice tone="danger">
            {`Past its date: ${past.map((i) => i.name).join(', ')}. Check it, or use fresh.`}
          </Notice>
        ) : null}
        <Section title="Ingredients">
          <View style={styles.servings}>
            <AppText style={styles.servingsLabel}>People</AppText>
            <Stepper label="People" value={servings} min={1} max={24} onChange={setServings} />
          </View>
          <Ingredients groups={groups} scale={servings / recipe.servings} />
          {hasAllergies ? (
            <AppText variant="detail" color="textSecondary">
              An AI wrote this recipe. With your allergies, read the label of everything in it.
            </AppText>
          ) : null}
        </Section>
        <Section title="Steps">
          {recipe.steps.map((step, i) => (
            <View key={i} accessible style={styles.step}>
              <AppText variant="heading" style={styles.number}>
                {i + 1}
              </AppText>
              <View style={styles.stepText}>
                <AppText>{step.text}</AppText>
                {step.minutes || step.doneWhen ? (
                  <AppText variant="detail" color="textSecondary">
                    {[
                      step.minutes ? formatMinutes(step.minutes) : null,
                      step.doneWhen ? `Done when ${step.doneWhen}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                ) : null}
              </View>
            </View>
          ))}
          {recipe.safeTemperature ? (
            <Notice announce={false}>{recipe.safeTemperature}</Notice>
          ) : null}
        </Section>
        <Lines title="Tips" lines={recipe.tips} />
        <Lines title="Swaps" lines={recipe.swaps} />
      </SheetScreen>
      {asking ? <MadeSheet recipeId={id} food={asking} onClose={() => setAsking(null)} /> : null}
    </>
  );
}

function Lines({ title, lines }: { title: string; lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <Section title={title}>
      {lines.map((line) => (
        <AppText key={line}>{line}</AppText>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  door: {
    gap: Space.s,
  },
  servings: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Space.m,
  },
  servingsLabel: {
    flexGrow: 1,
  },
  step: {
    flexDirection: 'row',
    gap: Space.m,
    paddingVertical: Space.xs,
  },
  number: {
    minWidth: Space.xl + Space.s,
  },
  stepText: {
    flex: 1,
    gap: Space.xs,
  },
});
