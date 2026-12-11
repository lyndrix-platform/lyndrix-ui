import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronLeft } from 'lucide-react'

/** Plugin and user management are pages of the settings; this leads back. */
export default function SettingsBackLink() {
  const { t } = useTranslation('ui')
  return (
    <Link to="/settings" className="lx-btn lx-btn--ghost lx-btn--sm mb-3 -ml-2">
      <ChevronLeft size={16} aria-hidden /> {t('nav.settings')}
    </Link>
  )
}
