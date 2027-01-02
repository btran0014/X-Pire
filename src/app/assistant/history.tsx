import { router } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Message, Notice } from '@/components/message';
import { Row } from '@/components/row';
import { DoorBackdrop, SheetRow, SheetTop } from '@/components/screen';
import { Space } from '@/constants/theme';
import { useConversations, useDeleteConversation } from '@/features/assistant/hooks';
import { chatDate } from '@/features/assistant/logic';
import { ASSISTANT_NAME, type Conversation } from '@/features/assistant/types';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { describeError } from '@/lib/errors';

const open = (chat: string) =>
  router.dismissTo({ pathname: '/(tabs)/assistant', params: { chat } });

export default function PastChatsScreen() {
  const theme = useTheme();
  const today = useToday();
  const chats = useConversations();
  const remove = useDeleteConversation();

  if (chats.isPending) return <Message busyLabel="Loading your chats" />;
  if (!chats.data) {
    return (
      <Message
        title="Couldn't load your chats"
        body={describeError(chats.error, 'Try again in a minute.')}>
        <Button label="Try again" onPress={() => void chats.refetch()} />
      </Message>
    );
  }
  if (chats.data.length === 0) {
    return (
      <Message title="No chats yet" body={`What you ask ${ASSISTANT_NAME} is saved here.`}>
        <Button label="Ask something" onPress={() => open('')} />
      </Message>
    );
  }

  const onDelete = async ({ id, title }: Conversation) => {
    const ok = await confirm('Delete this chat?', `"${title}" will be removed for good.`, 'Delete');
    if (ok) remove.mutate(id);
  };

  return (
    <DoorBackdrop>
      <FlatList
        data={chats.data}
        keyExtractor={(chat) => chat.id}
        contentInsetAdjustmentBehavior="automatic"
        ListHeaderComponent={
          <SheetTop>
            {remove.isError ? (
              <Notice tone="danger">
                {describeError(remove.error, "Couldn't delete that chat. Try again.")}
              </Notice>
            ) : null}
          </SheetTop>
        }
        renderItem={({ item: chat, index }) => (
          <SheetRow>
            <Row
              title={chat.title}
              last={index === chats.data.length - 1}
              detail={chatDate(chat.updated_at, today)}
              onPress={() => open(chat.id)}
              aside={
                <IconButton
                  icon="trash-can-outline"
                  label={`Delete ${chat.title}`}
                  onPress={() => void onDelete(chat)}
                />
              }
            />
          </SheetRow>
        )}
        contentContainerStyle={styles.list}
        // The sheet reaches the bottom of the screen even when the list is short.
        ListFooterComponent={<SheetRow>{null}</SheetRow>}
        ListFooterComponentStyle={[styles.listEnd, { backgroundColor: theme.sheet }]}
      />
    </DoorBackdrop>
  );
}

const styles = StyleSheet.create({
  list: {
    flexGrow: 1,
  },
  listEnd: {
    flexGrow: 1,
    minHeight: Space.xxl,
  },
});
