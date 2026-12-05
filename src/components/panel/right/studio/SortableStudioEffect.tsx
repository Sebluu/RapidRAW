import type { ReactNode } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import CollapsibleSection from '../../../ui/CollapsibleSection';
import type { StudioEffect } from '../../../../utils/effectStudio';

interface Props {
  children: ReactNode;
  effect: StudioEffect;
  isOpen: boolean;
  canReorder: boolean;
  onDragEnd(): void;
  onMove(direction: -1 | 1): void;
  onRemove(): void;
  onToggle(): void;
  onToggleVisibility(): void;
  title: string;
}

export default function SortableStudioEffect({
  children,
  effect,
  isOpen,
  canReorder,
  onDragEnd,
  onMove,
  onRemove,
  onToggle,
  onToggleVisibility,
  title,
}: Props) {
  const { t } = useTranslation();
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      as="div"
      value={effect.id}
      dragControls={dragControls}
      dragListener={false}
      dragMomentum={false}
      layout="position"
      onDragEnd={onDragEnd}
      className="relative shrink-0 rounded-lg"
    >
      <CollapsibleSection
        title={title}
        isOpen={isOpen}
        isContentVisible={effect.visible}
        visibilityOnHover={false}
        onToggle={onToggle}
        onToggleVisibility={onToggleVisibility}
        actions={
          <>
            <button
              type="button"
              aria-label={t('editor.effectStudio.reorder', { effect: title })}
              data-tooltip={t('editor.effectStudio.reorderHint')}
              disabled={!canReorder}
              className="p-1 rounded-full text-text-secondary hover:bg-bg-primary cursor-grab active:cursor-grabbing touch-none select-none disabled:opacity-30 disabled:cursor-default"
              onPointerDown={(event) => canReorder && dragControls.start(event)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                  event.preventDefault();
                  onMove(event.key === 'ArrowUp' ? -1 : 1);
                }
              }}
            >
              <GripVertical size={16} />
            </button>
            <button
              type="button"
              aria-label={`${t('editor.effectStudio.remove')}: ${title}`}
              data-tooltip={t('editor.effectStudio.remove')}
              className="p-1 rounded-full text-text-secondary hover:bg-bg-primary"
              onClick={onRemove}
            >
              <Trash2 size={16} />
            </button>
          </>
        }
      >
        {children}
      </CollapsibleSection>
    </Reorder.Item>
  );
}
