import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/message';
import { BottomBar, Section, SheetScreen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { AppText } from '@/components/text';
import { Space } from '@/constants/theme';
import { usePreferences } from '@/features/assistant/hooks';
import { Ingredients } from '@/features/assistant/ingredients';
import { chatDate } from '@/features/assistant/logic';
import { MadeButton } from '@/features/assistant/made-button';
import {
  formatMinutes,
  groupIngredients,
  recipeFacts,
  warningText,
  type SavedRecipe,
} from '@/features/assistant/recipe';
import { OtherTimers } from '@/features/assistant/timer-view';
import { useTimers } from '@/features/assistant/timers';
import { WithRecipe } from '@/features/assistant/with-recipe';
import { useActiveItems } from '@/features/items/hooks';
import { useToday } from '@/hooks/use-today';
import { daysUntil } from '@/lib/dates';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WithRecipe id={id}>{(saved) => <RecipeView key={saved.id} saved={saved} />}</WithRecipe>;
}

function RecipeView({ saved }: { saved: SavedRecipe }) {
  const { id, recipe, cookedAt } = saved;
  const today = useToday();
  const items = useActiveItems();
  const preferences = usePreferences();
  const [servings, setServings] = useState(recipe.servings);
  const { timers } = useTimers();

  const cook = (step: number, people: number) =>
    router.push({ pathname: '/assistant/cook/[id]', params: { id, step, servings: people } });

  const groups = groupIngredients(recipe, items.data);
  const food = groups.kitchen.flatMap(({ item }) => (item ? [item] : []));
  const past = food.filter((item) => daysUntil(item.expires_on, today) < 0);
  const hasAllergies = (preferences.data?.allergies.length ?? 0) > 0;

  return (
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
          <View style={styles.buttons}>
            <MadeButton recipeId={id} food={food} variant="secondary" />
            <Button label="Start cooking" icon="chef-hat" grow onPress={() => cook(0, servings)} />
          </View>
        </BottomBar>
      }>
      <OtherTimers
        timers={timers.filter((t) => t.recipeId === id)}
        recipeId={id}
        onOpen={(timer) => cook(timer.step, timer.servings)}
      />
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
        {recipe.safeTemperature ? <Notice announce={false}>{recipe.safeTemperature}</Notice> : null}
      </Section>
      <Lines title="Tips" lines={recipe.tips} />
      <Lines title="Swaps" lines={recipe.swaps} />
    </SheetScreen>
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
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
