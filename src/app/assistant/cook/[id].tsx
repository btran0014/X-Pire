import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/message';
import { BottomBar, SheetScreen } from '@/components/screen';
import { AppText } from '@/components/text';
import { Space } from '@/constants/theme';
import { MadeButton } from '@/features/assistant/made-button';
import {
  formatAmount,
  groupIngredients,
  ingredientsInStep,
  warningText,
  type SavedRecipe,
} from '@/features/assistant/recipe';
import { WithRecipe } from '@/features/assistant/with-recipe';
import { OtherTimers, StepTimer } from '@/features/assistant/timer-view';
import { isSameTimer, useTimers, type Timer } from '@/features/assistant/timers';
import { useActiveItems } from '@/features/items/hooks';
import { useAnnounce } from '@/hooks/use-announce';

/** Which step is open lives in the route, so a timer's notification can open its own. */
type Params = { id: string; step?: string; servings?: string };

const openStep = (step: number) => router.setParams({ step: String(step) });

const openTimer = (timer: Timer) =>
  router.navigate({
    pathname: '/assistant/cook/[id]',
    params: { id: timer.recipeId, step: timer.step, servings: timer.servings },
  });

export default function CookScreen() {
  const { id } = useLocalSearchParams<Params>();
  return <WithRecipe id={id}>{(saved) => <Cook key={saved.id} saved={saved} />}</WithRecipe>;
}

/** One step at a time, in large text, with the screen kept on: hands are busy and dirty. */
function Cook({ saved: { id, recipe } }: { saved: SavedRecipe }) {
  // Without this, leaving before the screen lock was granted is an uncaught error.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const params = useLocalSearchParams<Params>();
  const items = useActiveItems();
  const { timers, silent, start, stop } = useTimers();

  const last = recipe.steps.length - 1;
  const index = Math.min(Math.max(0, Math.trunc(Number(params.step)) || 0), last);
  const servings = Number(params.servings) > 0 ? Number(params.servings) : recipe.servings;
  const step = recipe.steps[index]!;
  const here = { recipeId: id, step: index };
  const needed = ingredientsInStep(step.text, recipe.ingredients);
  const food = groupIngredients(recipe, items.data).kitchen.flatMap(({ item }) => item ?? []);
  useAnnounce(`Step ${index + 1}. ${step.text}`);

  const finish = () => {
    stop((t) => t.recipeId === id);
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/assistant/recipe/[id]', params: { id } });
  };

  return (
    <SheetScreen
      door={
        <View style={styles.door}>
          <AppText variant="heading" color="onDoor" accessibilityRole="header">
            {`Step ${index + 1} of ${recipe.steps.length}`}
          </AppText>
          <AppText color="onDoor">{recipe.title}</AppText>
        </View>
      }
      footer={
        <BottomBar>
          <View style={styles.buttons}>
            {index > 0 ? (
              <Button
                label="Back"
                icon="chevron-left"
                variant="secondary"
                grow
                onPress={() => openStep(index - 1)}
              />
            ) : null}
            {index < last ? (
              <Button label="Next step" grow onPress={() => openStep(index + 1)} />
            ) : (
              <MadeButton recipeId={id} food={food} onMade={finish} />
            )}
          </View>
        </BottomBar>
      }>
      <OtherTimers
        timers={timers.filter((t) => !isSameTimer(t, here))}
        recipeId={id}
        onOpen={openTimer}
      />
      {index === 0 && recipe.warnings.length > 0 ? (
        <Notice tone="danger">{warningText(recipe.warnings)}</Notice>
      ) : null}
      <AppText variant="step" accessibilityLiveRegion="polite">
        {step.text}
      </AppText>
      {step.doneWhen ? (
        <AppText color="textSecondary">{`Done when ${step.doneWhen}`}</AppText>
      ) : null}
      {step.minutes ? (
        <StepTimer
          key={index}
          minutes={step.minutes}
          timer={timers.find((t) => isSameTimer(t, here))}
          silent={silent}
          onStart={(endsAt) =>
            void start({
              ...here,
              servings,
              recipeTitle: recipe.title,
              doneWhen: step.doneWhen,
              endsAt,
            })
          }
          onStop={() => stop((t) => isSameTimer(t, here))}
        />
      ) : null}
      {needed.length > 0 ? (
        <View style={styles.needed}>
          <AppText variant="bodyStrong" color="textSecondary" accessibilityRole="header">
            For this step
          </AppText>
          {needed.map((ingredient) => {
            const amount = formatAmount(ingredient, servings / recipe.servings);
            return (
              <AppText key={ingredient.name}>
                {amount ? <AppText variant="bodyStrong">{`${amount} `}</AppText> : null}
                {[ingredient.name, ingredient.note].filter(Boolean).join(', ')}
              </AppText>
            );
          })}
        </View>
      ) : null}
      {index === last && recipe.safeTemperature ? (
        <Notice announce={false}>{recipe.safeTemperature}</Notice>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  door: {
    gap: Space.xs,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
  needed: {
    gap: Space.s,
  },
});
