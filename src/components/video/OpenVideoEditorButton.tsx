import { Clapperboard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { openVideoEditor } from '../../store/videoProjects';

export default function OpenVideoEditorButton() {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="p-2 rounded-full transition-colors bg-surface hover:bg-card-active text-text-primary"
      aria-label={t('video.project.openEditor')}
      data-tooltip={t('video.project.openEditor')}
      onClick={() => void openVideoEditor()}
    >
      <Clapperboard size={20} />
    </button>
  );
}
