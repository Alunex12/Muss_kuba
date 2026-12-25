import { useEffect, useRef } from 'react';
import { useIncomingShare } from 'expo-sharing';
import { splitShared } from '@musskuba/core';
import { checkVideo, shrink, type Media } from './pictures';
import type { Incoming } from './store';

/** Receives what other apps share to Muss Kuba. The share sheet entry is set up by expo-sharing in app.json. */
export function useShared(open: (i: Incoming) => void) {
  const { sharedPayloads, resolvedSharedPayloads, isResolving, clearSharedPayloads } = useIncomingShare();
  const latest = useRef(open);
  latest.current = open;

  useEffect(() => {
    if (!sharedPayloads.length || isResolving) return;
    (async () => {
      const text = sharedPayloads.filter((p) => p.shareType === 'text' || p.shareType === 'url').map((p) => p.value).join('\n');
      const media: Media[] = [];
      for (const p of resolvedSharedPayloads) {
        if (!p.contentUri) continue;
        try {
          if (p.contentType === 'image') media.push(await shrink(p.contentUri));
          else if (p.contentType === 'video') media.push(checkVideo(p.contentUri, p.contentMimeType, p.contentSize));
        } catch { /* skip a file that can't be opened, and keep the rest */ }
      }
      const { url, rest } = splitShared(text);
      clearSharedPayloads();
      if (url || rest || media.length) latest.current({ url, text: rest, media: media.slice(0, 6) });
    })();
  }, [sharedPayloads, resolvedSharedPayloads, isResolving, clearSharedPayloads]);
}
