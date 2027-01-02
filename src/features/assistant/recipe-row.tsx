import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Dish } from '@/components/dish';
import { Notice } from '@/components/message';
import { Row } from '@/components/row';
import { Space } from '@/constants/theme';

import { recipeFacts, warningText, type SavedRecipe } from './recipe';

/** The recipes under an answer. Each opens its own screen. */
export function RecipeRows({ recipes }: { recipes: readonly SavedRecipe[] }) {
  if (recipes.length === 0) return null;
  return (
    <View>
      {recipes.map(({ id, recipe, cookedAt }, i) => (
        <View key={id} style={styles.recipe}>
          <Row
            accessibilityLabel={`${recipe.title}, ${recipeFacts(recipe)}${cookedAt ? ', made before' : ''}`}
            title={recipe.title}
            detail={`${recipeFacts(recipe)}${cookedAt ? ' · Made' : ''}`}
            leading={<Dish name={recipe.title} />}
            last={i === recipes.length - 1 || recipe.warnings.length > 0}
            onPress={() => router.push({ pathname: '/assistant/recipe/[id]', params: { id } })}
          />
          {recipe.warnings.length > 0 ? (
            <Notice tone="danger" announce={false}>
              {warningText(recipe.warnings)}
            </Notice>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  recipe: {
    gap: Space.xs,
  },
});
