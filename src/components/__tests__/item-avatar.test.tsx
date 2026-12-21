import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ItemAvatar } from '../item-avatar';

jest.mock('expo-image', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
  const { View } = require('react-native');
  return { Image: (props: object) => <View testID="photo" {...props} /> };
});

const PHOTO = 'https://images.openfoodfacts.org/images/products/';
const hidden = { includeHiddenElements: true };

describe('ItemAvatar', () => {
  it('falls back to the emoji when a photo fails, but tries a different photo', async () => {
    await render(<ItemAvatar name="Milk" imageUrl={`${PHOTO}a.jpg`} />);
    await fireEvent(screen.getByTestId('photo', hidden), 'error');
    expect(screen.queryByTestId('photo', hidden)).toBeNull();
    expect(screen.getByText('🥛', hidden)).toBeTruthy();

    await screen.rerender(<ItemAvatar name="Milk" imageUrl={`${PHOTO}b.jpg`} />);
    expect(screen.getByTestId('photo', hidden)).toBeTruthy();
  });
});
