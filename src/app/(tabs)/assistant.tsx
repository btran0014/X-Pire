import { router } from 'expo-router';
import { useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { KeyboardArea } from '@/components/keyboard-area';
import { Message, Notice } from '@/components/message';
import { Row } from '@/components/row';
import { BottomBar, DoorBackdrop, DoorHeader, Section } from '@/components/screen';
import { AppText } from '@/components/text';
import { Gutter, Radius, Size, Space } from '@/constants/theme';
import { Composer } from '@/features/assistant/composer';
import { usePreferences } from '@/features/assistant/hooks';
import { preferencesSummary, starterQuestions } from '@/features/assistant/logic';
import { TurnView } from '@/features/assistant/turn-view';
import { ASSISTANT_NAME } from '@/features/assistant/types';
import { useChat } from '@/features/assistant/use-chat';
import { useActiveItems } from '@/features/items/hooks';
import { useAnnounce } from '@/hooks/use-announce';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { describeError } from '@/lib/errors';

export default function AssistantScreen() {
  const theme = useTheme();
  const chat = useChat();
  const { asked, turns } = chat;
  const loading = !chat.isNew && !asked && chat.messages.isPending;
  const failed = !chat.isNew && !asked && chat.messages.isError && turns.length === 0;

  const newest = turns.at(-1);
  const scroll = useNewestInView(
    asked ? `${asked.requestId} ${asked.error ? 'failed' : 'waiting'}` : `${newest?.requestId}`,
  );
  useAnnounce(chat.arrived);

  const header = (
    <DoorHeader
      title={ASSISTANT_NAME}
      summary={chat.isNew ? 'Your AI kitchen buddy' : undefined}
      actions={
        <>
          {chat.isNew ? null : (
            <IconButton
              icon="chat-plus-outline"
              label="New chat"
              color="onDoor"
              onPress={chat.startNew}
            />
          )}
          <IconButton
            icon="history"
            label="Past chats"
            color="onDoor"
            onPress={() => router.push('/assistant/history')}
          />
        </>
      }
    />
  );

  if (loading || failed) {
    return (
      <DoorBackdrop>
        {header}
        {loading ? (
          <Message busyLabel="Loading chat" />
        ) : (
          <Message
            title="Couldn't load this chat"
            body={describeError(chat.messages.error, 'Try again in a minute.')}>
            <Button label="Try again" onPress={() => void chat.messages.refetch()} />
          </Message>
        )}
      </DoorBackdrop>
    );
  }

  return (
    <DoorBackdrop>
      {header}
      <KeyboardArea>
        <View style={[styles.flex, { backgroundColor: theme.door }]}>
          <ScrollView
            {...scroll.props}
            style={[styles.sheet, { backgroundColor: theme.sheet }]}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            {chat.isNew ? <Welcome onAsk={chat.ask} /> : null}
            {turns.map((turn) => (
              <TurnView
                key={turn.requestId}
                question={turn.question}
                answer={turn.answer}
                recipes={turn.recipes}
                proposal={turn.proposal}
                live={turn === newest && chat.arrived !== null}
                onLayout={turn === newest && !asked ? scroll.onNewestLayout : undefined}
              />
            ))}
            {asked ? (
              <TurnView
                key={asked.requestId}
                question={asked.text}
                answer={null}
                onLayout={scroll.onNewestLayout}>
                {asked.error ? (
                  <View style={styles.error}>
                    <Notice tone="danger">{asked.error.message}</Notice>
                    {asked.error.code === 'conversation_gone' ? (
                      <Button
                        label="Ask in a new chat"
                        variant="secondary"
                        onPress={chat.askInNewChat}
                      />
                    ) : (
                      <Button label="Try again" variant="secondary" onPress={chat.retry} />
                    )}
                  </View>
                ) : (
                  <Notice tone="busy">{`${ASSISTANT_NAME} is thinking…`}</Notice>
                )}
              </TurnView>
            ) : null}
          </ScrollView>
        </View>
        <BottomBar insetBottom={false}>
          <Composer disabled={chat.waiting} onSend={chat.ask} />
        </BottomBar>
      </KeyboardArea>
    </DoorBackdrop>
  );
}

/** What a new chat shows: questions to start with, what can't be eaten, and where it all goes. */
function Welcome({ onAsk }: { onAsk: (question: string) => void }) {
  const today = useToday();
  const items = useActiveItems();
  const preferences = usePreferences();
  return (
    <>
      <Section title="What can I help with?">
        <View>
          {starterQuestions(items.data ?? [], today).map((question, i, all) => (
            <Row
              key={question}
              title={question}
              icon="chat-question-outline"
              last={i === all.length - 1}
              onPress={() => onAsk(question)}
            />
          ))}
        </View>
      </Section>
      <Section title="Before you ask">
        <Row
          title="Allergies and diet"
          detail={preferences.isError ? "Couldn't load them" : preferencesSummary(preferences.data)}
          icon="food-off-outline"
          last
          onPress={() => router.push('/assistant/preferences')}
        />
        <AppText variant="detail" color="textSecondary">
          {ASSISTANT_NAME} is an AI and can get things wrong, so check labels and trust your senses.
          Your questions go to Google Gemini with your food list, allergies and diet. Google may use
          them to improve its products.
        </AppText>
      </Section>
    </>
  );
}

/**
 * Scrolls so the newest question is at the top with its answer under it: a long answer is read
 * from its start, not its end. Happens once for each `moment`: asked, failed, answered.
 */
function useNewestInView(moment: string) {
  const ref = useRef<ScrollViewInstance>(null);
  const shown = useRef('');
  const atEnd = useRef(true);
  return {
    onNewestLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      if (shown.current === moment) return;
      // Opening a saved chat jumps there; only a live one glides.
      const animated = shown.current !== '';
      shown.current = moment;
      const y = Math.max(0, nativeEvent.layout.y - Space.l);
      requestAnimationFrame(() => ref.current?.scrollTo({ y, animated }));
    },
    props: {
      ref,
      scrollEventThrottle: 100,
      onScroll: ({ nativeEvent: e }: { nativeEvent: ScrollMetrics }) => {
        atEnd.current =
          e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - Space.xxl;
      },
      // The keyboard opening makes the list shorter: keep the end of the chat above it.
      onLayout: () => {
        if (atEnd.current && shown.current) ref.current?.scrollToEnd({ animated: false });
      },
    },
  };
}

type ScrollMetrics = {
  contentOffset: { y: number };
  contentSize: { height: number };
  layoutMeasurement: { height: number };
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: Size.maxContent,
    alignSelf: 'center',
    gap: Space.xxl,
    paddingHorizontal: Gutter,
    paddingTop: Space.xl + Space.xs,
    paddingBottom: Space.xxl,
  },
  error: {
    gap: Space.m,
  },
});
