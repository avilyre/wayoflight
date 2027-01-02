import { Check } from 'lucide-react'
import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import type { GamePlayer } from '../game-player'
import { mailTabs, type CityStatus, type MailTab } from './mail-api'
import { MailDetailSheet } from './mail-detail-sheet'
import { formatMailExpiration } from './mail-format'
import { useMail } from './use-mail'

const emptyCopy: Record<MailTab, string> = {
  unread: 'Nenhuma mensagem não lida.',
  read: 'Nenhuma mensagem lida.',
}

export function MailSheet({
  game,
  onStatusChange,
  onClose,
}: {
  game: GamePlayer
  onStatusChange?: (status: CityStatus) => void
  onClose: () => void
}) {
  const { mails, loadError, reload, pendingId, markRead, claim } = useMail(
    game,
    onStatusChange,
  )
  const [tab, setTab] = useState<MailTab>('unread')
  const [selection, setSelection] = useState<{
    mailId: string
    trigger: HTMLButtonElement
  }>()

  const selectedMail = mails?.find(({ id }) => id === selection?.mailId)
  const blocked = Boolean(pendingId || selectedMail)
  const unreadCount = mails?.filter((entry) => !entry.read).length ?? 0

  return (
    <>
      <Tabs.Root
        value={tab}
        onValueChange={(nextTab) => setTab(nextTab as MailTab)}
        className="contents"
      >
        <BottomSheet
          open
          size="expanded"
          title="Correio"
          onClose={onClose}
          dismissDisabled={Boolean(pendingId)}
          contentKey={tab}
          icon={
            <img
              src={getGameImage('interface', 'mail')}
              alt=""
              className="size-10 object-contain"
            />
          }
          tabs={
            <Tabs.List aria-label="Categorias do correio">
              {mailTabs.map(([id, label]) => (
                <Tabs.Trigger key={id} disabled={blocked} value={id}>
                  {id === 'unread' && unreadCount > 0
                    ? `${label} (${unreadCount})`
                    : label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          }
        >
          <div className="mx-auto max-w-4xl p-3 sm:p-5">
            {loadError && !selectedMail && (
              <div className="space-y-2 px-4 py-4 text-center">
                <Text as="p" role="alert" variant="body-sm">
                  Não foi possível carregar o correio.
                </Text>
                <Button variant="outline" onClick={reload}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {!mails && !loadError && (
              <div
                role="status"
                aria-label="Carregando correio"
                className="py-6"
              >
                <ActivityDots />
              </div>
            )}
            {mails &&
              mailTabs.map(([id]) => {
                const entries = mails.filter((entry) =>
                  id === 'unread' ? !entry.read : entry.read,
                )
                return (
                  <Tabs.Content key={id} value={id} className="space-y-2">
                    {entries.length === 0 ? (
                      <Text
                        as="p"
                        variant="body-sm"
                        tone="secondary"
                        className="px-4 py-5 text-center text-balance"
                      >
                        {emptyCopy[id]}
                      </Text>
                    ) : (
                      <ul className="space-y-2" role="list">
                        {entries.map((entry) => {
                          const expiration = formatMailExpiration(
                            entry.expiresAt,
                          )
                          const subtitle = entry.hasRewards
                            ? `${expiration} • Contém recompensas`
                            : expiration
                          return (
                            <li key={entry.id}>
                              <ListEntry
                                title={entry.title}
                                description={subtitle}
                                opensDialog
                                buttonProps={{ disabled: blocked }}
                                icon={
                                  entry.read ? (
                                    <Check
                                      aria-hidden="true"
                                      className="size-6 text-[var(--bronze-highlight)]"
                                      strokeWidth={2.5}
                                    />
                                  ) : (
                                    <img
                                      src={getGameImage('materials', 'scroll')}
                                      alt=""
                                      className="size-10 object-contain"
                                    />
                                  )
                                }
                                onClick={(event) =>
                                  setSelection({
                                    mailId: entry.id,
                                    trigger: event.currentTarget,
                                  })
                                }
                              />
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </Tabs.Content>
                )
              })}
          </div>
        </BottomSheet>
      </Tabs.Root>
      {selectedMail && (
        <MailDetailSheet
          key={selectedMail.id}
          mail={selectedMail}
          pending={pendingId === selectedMail.id}
          onClose={() => setSelection(undefined)}
          onMarkRead={() =>
            void markRead(selectedMail, () => setSelection(undefined))
          }
          onClaim={() =>
            void claim(
              selectedMail,
              () => setSelection(undefined),
              selection?.trigger,
            )
          }
        />
      )}
    </>
  )
}
