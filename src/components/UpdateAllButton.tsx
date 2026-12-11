import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowUpCircle } from 'lucide-react'
import Dialog from './Dialog'
import { apiFetch } from '../lib/api'
import { toast } from '../lib/toast'
import { collectUpdates } from '../lib/systemHealth'
import type { PluginOut } from '../lib/types'

/** Starts an upgrade of every plugin with a newer release, after a confirmation. */
export default function UpdateAllButton() {
  const { t } = useTranslation('ui')
  const queryClient = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const { data: plugins } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })
  const outdated = collectUpdates(plugins)

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch<{ count: number; started: { plugin_id: string; version: string }[] }>(
        '/api/plugins/upgrade-all',
        { method: 'POST' },
      ),
    onSuccess: (r) => {
      setConfirm(false)
      toast.success(t('plugins_page.update_all_started', { count: r.count }))
      void queryClient.invalidateQueries({ queryKey: ['plugin-operations'] })
      void queryClient.invalidateQueries({ queryKey: ['plugins'] })
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('plugins_page.update_failed')),
  })

  if (outdated.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirm(true)}
        className="lx-btn lx-btn--secondary lx-btn--sm shrink-0"
        title={t('plugins_page.update_all_tip', { count: outdated.length })}
      >
        <ArrowUpCircle size={14} aria-hidden />
        {t('plugins_page.update_all', { count: outdated.length })}
      </button>
      {confirm && (
        <Dialog
          title={t('plugins_page.update_all_confirm_title')}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button type="button" onClick={() => setConfirm(false)} className="lx-btn lx-btn--secondary" data-autofocus>
                {t('plugins_page.cancel')}
              </button>
              <button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending} className="lx-btn lx-btn--primary">
                {mutation.isPending ? t('plugins_page.upgrading') : t('plugins_page.update_all_confirm_btn')}
              </button>
            </>
          }
        >
          <p className="text-sm text-[var(--lx-text-muted)] mb-4">{t('plugins_page.update_all_confirm_body')}</p>
          <ul className="flex flex-col gap-1.5">
            {outdated.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm">
                <span className="text-[var(--lx-text)] truncate">{p.name}</span>
                <span className="lx-mono text-xs text-[var(--lx-text-muted)] shrink-0 ml-3">
                  {p.version} → {p.latest_version}
                </span>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  )
}
