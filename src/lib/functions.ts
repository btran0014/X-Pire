import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

/** An edge function said no, or couldn't be reached. The message is written for the person. */
export class FunctionError extends Error {
  constructor(
    message: string,
    /** The server's error code, or 'network' when it couldn't be reached. */
    public code: string,
  ) {
    super(message);
  }
}

/** Calls one of our edge functions. Throws only FunctionErrors. */
export async function callFunction<T>(name: string, body: object, fallback: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const reply = (await error.context.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;
      throw new FunctionError(reply?.message ?? fallback, reply?.error ?? 'http');
    }
    throw new FunctionError(
      "Can't reach the server. Check your connection and try again.",
      'network',
    );
  }
  if (!data) throw new FunctionError('Empty response from the server.', 'empty');
  return data;
}
