import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { clock, videoAt, videoSite, type Video } from '@musskuba/core';
import { own, tr } from '../i18n/tr';
import { Button, Text } from './kit';
import { link } from './link';
import { Glyph } from './art';
import { makeStyles, useColor } from './scheme';
import { font, space } from './theme';

/** "Video on YouTube, 4:05". */
export const videoFacts = (v: Video) => `${v.file ? 'Video' : `Video on ${videoSite(v)}`}${v.seconds ? `, ${clock(v.seconds)}` : ''}`;
const FIRST = 6;

/** The video from the recipe's page, with the moments that the page itself lists. */
export function RecipeVideo({ video, page }: { video: Video; page?: string }) {
  const color = useColor();
  const s = useStyles();
  /** Where the player starts. Each tap is a new object, so the same moment can be tapped twice. */
  const [from, setFrom] = useState<{ at: number } | null>(null);
  const [all, setAll] = useState(false);
  const moments = video.moments ?? [];
  const shown = all ? moments : moments.slice(0, FIRST);

  return (
    <View style={s.card}>
      {video.title !== '' && <Text raw kind="strong">{own(video.title)}</Text>}
      <Text kind="small" tint={color.muted}>{videoFacts(video)}</Text>
      {from
        ? <Player url={video.url} from={from} {...(page ? { page } : {})} />
        : (
          <Pressable accessibilityRole={video.file ? 'button' : 'link'} style={({ pressed }) => [s.play, pressed && { opacity: 0.8 }]} {...(video.file ? { onPress: () => setFrom({ at: 0 }) } : link(video.url))}>
            <Glyph name="film" size={20} tint={color.onButton} />
            <Text kind="strong" tint={color.onButton}>Play video</Text>
          </Pressable>
        )}
      {moments.length > 0 && <Text kind="strong" style={{ paddingTop: space.s }}>Key moments</Text>}
      {shown.map((m) => {
        const url = video.file ? null : videoAt(video, m.at);
        const row = <><Text raw tint={color.accent} style={s.time}>{clock(m.at)}</Text><Text raw style={{ flex: 1 }}>{own(m.name)}</Text></>;
        if (!video.file && !url) return <View key={m.at} style={s.moment}>{row}</View>;
        return (
          <Pressable key={m.at} accessibilityRole={url ? 'link' : 'button'} accessibilityLabel={`${tr('Play video')}, ${clock(m.at)}, ${m.name}`} style={({ pressed }) => [s.moment, pressed && { opacity: 0.7 }]} {...(url ? link(url) : { onPress: () => setFrom({ at: m.at }) })}>
            {row}
          </Pressable>
        );
      })}
      {moments.length > shown.length && <View style={{ alignItems: 'flex-start' }}><Button tone="plain" label="Show all moments" onPress={() => setAll(true)} /></View>}
    </View>
  );
}

function Player({ url, from, page }: { url: string; from: { at: number }; page?: string }) {
  const color = useColor();
  const s = useStyles();
  const [failed, setFailed] = useState(false);
  const focused = useIsFocused();
  const player = useVideoPlayer(url);
  useEffect(() => { const sub = player.addListener('statusChange', ({ status }) => setFailed(status === 'error')); return () => sub.remove(); }, [player]);
  useEffect(() => { player.currentTime = from.at; player.play(); }, [player, from]);
  // Cooking opens on top of this screen, and a video that goes on talking would drown the timers.
  useEffect(() => { if (!focused) player.pause(); }, [player, focused]);
  if (failed) return (
    <View style={{ gap: space.xs }}>
      <Text tint={color.amber}>This video couldn’t be played here.</Text>
      {page && <Text tint={color.accent} accessibilityRole="link" style={s.open} {...link(page)}>Open the recipe’s page</Text>}
    </View>
  );
  return <VideoView player={player} nativeControls contentFit="contain" style={s.player} accessibilityLabel={tr('Video')} />;
}

const useStyles = makeStyles((color) => ({
  card: { marginHorizontal: space.l, marginBottom: space.m, padding: space.m, gap: space.xs, borderRadius: 16, backgroundColor: color.tint },
  play: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, minHeight: 48, marginTop: space.s, borderRadius: 24, backgroundColor: color.button, paddingHorizontal: space.l },
  player: { width: '100%', aspectRatio: 16 / 9, marginTop: space.s, borderRadius: 12, backgroundColor: '#000' },
  moment: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 48 },
  time: { fontFamily: font.bold, minWidth: 48 },
  open: { fontFamily: font.bold, textDecorationLine: 'underline', paddingVertical: space.s },
}));
