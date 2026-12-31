import { createElement, type ReactElement } from 'react';

import { Radius, Size, Space, type Theme } from '@/constants/theme';

/** The browser's own date or time input, dressed like ValueButton. Web preview only. */
export function webValueInput(
  theme: Theme,
  props: {
    type: 'date' | 'time';
    value: string;
    min?: string;
    'aria-label': string;
    onChange: (e: { target: { value: string } }) => void;
  },
): ReactElement {
  return createElement('input', {
    ...props,
    style: {
      fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      fontSize: 17,
      fontWeight: 600,
      padding: `0 ${Space.l}px`,
      minHeight: Size.touch,
      border: 'none',
      borderRadius: Radius.round,
      background: theme.well,
      color: theme.text,
    },
  });
}
