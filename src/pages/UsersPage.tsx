import { useId, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { apiFetch } from '../lib/api'
import Dialog from '../components/Dialog'
import PageHeader from '../components/PageHeader'
import SettingsBackLink from '../components/SettingsBackLink'
import { ErrorBlock, LoadingBlock } from '../components/PageState'
import Tabs from '../components/Tabs'
import { isSystemFlag } from './users/permissionModel'
import { errorMessage, useUsers } from './users/queries'
import { Avatar, Badge, Chip, inputCls } from './users/shared'
import UserDetailPanel from './users/UserDetailPanel'
import GroupsTab from './users/GroupsTab'

// ── Create user modal ─────────────────────────────────────────────────────────

function CreateUserModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('ui')
  const qc = useQueryClient()
  const formId = useId()
  const [form, setForm] = useState({ username: '', password: '', full_name: '', email: '' })
  const [error, setError] = useState<string | null>(null)

  const mut = useMutation({
    mutationFn: () => apiFetch('/api/users', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      onClose()
    },
    onError: (e) => setError(errorMessage(e, t('common.error'))),
  })

  const fields: { label: string; key: keyof typeof form; type?: string; autoComplete: string }[] = [
    { label: t('users_page.field_username'), key: 'username', autoComplete: 'off' },
    { label: t('users_page.field_password'), key: 'password', type: 'password', autoComplete: 'new-password' },
    { label: t('users_page.field_full_name'), key: 'full_name', autoComplete: 'off' },
    { label: t('users_page.field_email'), key: 'email', type: 'email', autoComplete: 'off' },
  ]
  const canSubmit = !!form.username && !!form.password && !mut.isPending

  return (
    <Dialog
      title={t('users_page.create_user_title')}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" onClick={onClose} className="lx-btn lx-btn--secondary">
            {t('plugins_page.cancel')}
          </button>
          <button type="submit" form={formId} disabled={!canSubmit} className="lx-btn lx-btn--primary">
            {mut.isPending ? t('users_page.creating') : t('users_page.create')}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (canSubmit) mut.mutate()
        }}
      >
        {fields.map(({ label, key, type, autoComplete }, i) => (
          <div key={key}>
            <label htmlFor={`${formId}-${key}`} className="lx-label">
              {label}
            </label>
            <input
              id={`${formId}-${key}`}
              className={inputCls}
              type={type ?? 'text'}
              autoComplete={autoComplete}
              data-autofocus={i === 0 ? '' : undefined}
              value={form[key]}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
            />
          </div>
        ))}
        {error && (
          <p role="alert" className="text-xs text-[var(--lx-state-down)]">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  )
}

// ── Users tab ─────────────────────────────────────────────────────────────────

const MAX_GROUP_CHIPS = 3

function UsersTab() {
  const { t } = useTranslation('ui')
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const { data: users, isLoading, isError, error, refetch, isFetching } = useUsers()
  // Derived from the list so the panel refreshes after every save.
  const selectedUser = users?.find((u) => u.username === selectedName) ?? null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        {/* No count while it is unknown — "0 users" during a load or a failure is a false statement. */}
        <span className="text-xs text-[var(--lx-text-muted)]">
          {users ? t('users_page.user_count', { count: users.length }) : ''}
        </span>
        <button type="button" onClick={() => setCreating(true)} className="lx-btn lx-btn--primary lx-btn--sm">
          <Plus size={14} aria-hidden />
          {t('users_page.create_user_btn')}
        </button>
      </div>

      {isLoading && <LoadingBlock />}
      {isError && !users && (
        <ErrorBlock
          title={t('users_page.load_failed', { defaultValue: 'Die Benutzerliste konnte nicht geladen werden.' })}
          error={error}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      )}

      <div className="flex flex-col gap-1">
        {(users ?? []).map((u) => {
          const flags = u.roles.filter(isSystemFlag)
          const groups = u.groups.slice(0, MAX_GROUP_CHIPS)
          const more = u.groups.length - groups.length
          return (
            <button
              type="button"
              key={u.username}
              onClick={() => setSelectedName(u.username)}
              aria-haspopup="dialog"
              className="group flex items-center justify-between gap-3 px-4 py-3 rounded-md text-left bg-[var(--lx-surface-glass)] border border-[var(--lx-border-soft)] hover:border-[var(--lx-accent)] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={u.username} />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--lx-text)] truncate">{u.full_name || u.username}</p>
                  <p className="text-xs text-[var(--lx-text-muted)] truncate">@{u.username}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                {flags.map((f) => (
                  <Badge key={f} label={t(`users_page.flag_${f}`)} />
                ))}
                {groups.map((g) => (
                  <Chip key={g} label={g} tone="group" />
                ))}
                {more > 0 && <Chip label={`+${more}`} tone="muted" title={u.groups.slice(MAX_GROUP_CHIPS).join(', ')} />}
              </div>
            </button>
          )
        })}
      </div>

      {selectedUser && (
        <UserDetailPanel key={selectedUser.username} user={selectedUser} onClose={() => setSelectedName(null)} />
      )}
      {creating && <CreateUserModal onClose={() => setCreating(false)} />}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

type Tab = 'users' | 'groups'

export default function UsersPage() {
  const { t } = useTranslation('ui')
  const [tab, setTab] = useState<Tab>('users')

  const tabs: { id: Tab; label: string }[] = [
    { id: 'users', label: t('users_page.tab_users') },
    { id: 'groups', label: t('users_page.tab_groups') },
  ]

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-8">
      <SettingsBackLink />
      <PageHeader title={t('users_page.page_title')} subtitle={t('users_page.page_subtitle')} />

      <Tabs tabs={tabs} active={tab} onChange={setTab} label={t('users_page.page_title')} className="mb-6" />

      {tab === 'users' && <UsersTab />}
      {tab === 'groups' && <GroupsTab />}
    </div>
  )
}
