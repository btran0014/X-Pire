import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

import { supabase } from '@/lib/supabase';

import { OFF_IMAGE_PREFIX, searchProducts } from '../products/openfoodfacts';
import { photoCandidates, photoQuery, pickPhotoMatch, withAutoPhoto } from './photos';
import type { ReviewRow } from './review';

/** Photos of the user's own earlier items with the same names (repeat purchases), by name. */
async function fetchHistoryPhotos(names: readonly string[]): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from('items')
    .select('name, image_url')
    .in('name', [...new Set(names)])
    .not('image_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  const photos = new Map<string, string>();
  for (const row of data) {
    const key = row.name.toLowerCase();
    if (row.image_url?.startsWith(OFF_IMAGE_PREFIX) && !photos.has(key)) {
      photos.set(key, row.image_url);
    }
  }
  return photos;
}

/**
 * Once the review screen opens, looks for photos of the packaged items on the receipt: first
 * the user's earlier items with the same name, then Open Food Facts, one search at a time so
 * the user's own searches never wait long. Returns true while it is still looking.
 */
export function useAutoPhotos(
  initialRows: readonly ReviewRow[],
  setRows: Dispatch<SetStateAction<ReviewRow[]>>,
): boolean {
  const [searching, setSearching] = useState(() => photoCandidates(initialRows).length > 0);

  useEffect(() => {
    const targets = photoCandidates(initialRows);
    if (targets.length === 0) return;
    const controller = new AbortController();
    const { signal } = controller;

    const run = async () => {
      let history = new Map<string, string>();
      try {
        history = await fetchHistoryPhotos(targets.map((row) => row.name));
      } catch {
        // Not worth stopping for; Open Food Facts can still help.
      }
      for (const row of targets) {
        if (signal.aborted) return;
        const earlier = history.get(row.name.toLowerCase());
        if (earlier) {
          setRows((rows) => withAutoPhoto(rows, row.key, row.name, earlier, false));
          continue;
        }
        const products = await searchProducts(photoQuery(row), 5, signal);
        const match = pickPhotoMatch(row, products);
        if (match?.imageUrl && !signal.aborted) {
          const url = match.imageUrl;
          setRows((rows) => withAutoPhoto(rows, row.key, row.name, url, true));
        }
      }
    };

    run()
      .catch(() => {
        // Open Food Facts busy or offline: leave the rest to "Find product".
      })
      .finally(() => {
        if (!signal.aborted) setSearching(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the rows the scan returned
  }, []);

  return searching;
}
