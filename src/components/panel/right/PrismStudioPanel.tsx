import { lazy, Suspense, useMemo, useState } from 'react';
import { Reorder } from 'framer-motion';
import { Plus, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PanelHeader from '../../ui/PanelHeader';
import Text from '../../ui/Text';
import { TextVariants, TextWeights } from '../../../types/typography';
import { useEditorStore } from '../../../store/useEditorStore';
import { useEditorActions } from '../../../hooks/useEditorActions';
import { useReorderableList } from '../../../hooks/useReorderableList';
import SortableStudioEffect from './studio/SortableStudioEffect';
import LookSliderKeyframes from '../../video/inspector/LookSliderKeyframes';
import { useEditorLookItem } from '../../video/inspector/LookKeyframes';
import {
  createStudioEffect,
  normalizeEffectStudio,
  reorderStudioEffects,
  STUDIO_EFFECT_TYPES,
  type EffectStudioState,
  type StudioEffect,
  type StudioEffectType,
} from '../../../utils/effectStudio';

const KaleidoscopeControls = lazy(() => import('./studio/KaleidoscopeControls'));
const CreativeEffectControls = lazy(() => import('./studio/CreativeEffectControls'));

export default function PrismStudioPanel({ onNavigateToCommunity }: { onNavigateToCommunity(): void }) {
  const { t } = useTranslation();
  const l = (key: string): string => t(`editor.effectStudio.${key}` as 'editor.effectStudio.title');
  const selectedImage = useEditorStore((state) => state.selectedImage);
  const lookTarget = useEditorLookItem();
  const hasTarget = !!selectedImage || !!lookTarget;
  const saved = useEditorStore((state) => state.adjustments.effectStudio);
  const { setAdjustments } = useEditorActions();
  const [expanded, setExpanded] = useState<Partial<Record<StudioEffectType, boolean>>>({});
  const studio = useMemo(() => normalizeEffectStudio(saved), [saved]);
  const savedOrder = useMemo(() => studio.effects.map((effect) => effect.id), [studio]);

  const change = (update: (state: EffectStudioState) => EffectStudioState, label?: string) =>
    setAdjustments((previous) => {
      const state = normalizeEffectStudio(previous.effectStudio);
      const next = update(state);
      return next === state ? previous : { ...previous, effectStudio: next };
    }, label);

  const addEffect = (type: StudioEffectType) => {
    change(
      (state) =>
        state.effects.some((effect) => effect.type === type)
          ? state
          : { ...state, effects: [...state.effects, createStudioEffect(type)] },
      t('editor.effectStudio.history.add', { effect: l(type) }),
    );
    setExpanded((state) => ({ ...state, [type]: true }));
  };

  const saveEffect = (next: StudioEffect) =>
    change((state) => ({
      ...state,
      effects: state.effects.map((effect) => (effect.id === next.id ? next : effect)),
    }));

  const toggleVisibility = (target: StudioEffect) =>
    change(
      (state) => ({
        ...state,
        effects: state.effects.map((effect) =>
          effect.id === target.id ? { ...effect, visible: !effect.visible } : effect,
        ),
      }),
      t('editor.effectStudio.history.toggle', { effect: l(target.type) }),
    );

  const removeEffect = (target: StudioEffect) => {
    change(
      (state) => ({ ...state, effects: state.effects.filter((effect) => effect.id !== target.id) }),
      t('editor.effectStudio.history.remove', { effect: l(target.type) }),
    );
    setExpanded((state) => ({ ...state, [target.type]: false }));
  };

  const commitOrder = (order: string[]) =>
    change((state) => reorderStudioEffects(state, order), t('editor.effectStudio.history.reorder'));
  const effects = useReorderableList(savedOrder, commitOrder);
  const moveEffect = (id: string, direction: -1 | 1) => {
    const index = savedOrder.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= savedOrder.length) return;
    const next = [...savedOrder];
    [next[index], next[target]] = [next[target], next[index]];
    effects.handleReorder(next);
    commitOrder(next);
  };

  return (
    <section className="flex h-full flex-col" aria-label={l('title')}>
      <PanelHeader title={l('title')}>
        <button
          type="button"
          className="p-2 rounded-full hover:bg-card-active text-text-secondary hover:text-text-primary"
          aria-label={t('editor.presets.status.getCommunity')}
          data-tooltip={t('editor.presets.status.getCommunity')}
          onClick={onNavigateToCommunity}
        >
          <Users size={20} />
        </button>
      </PanelHeader>
      <Reorder.Group
        as="div"
        axis="y"
        layoutScroll
        values={effects.order}
        onReorder={effects.handleReorder}
        className="min-h-0 flex flex-col gap-2 overflow-y-auto custom-scrollbar p-3"
      >
        {!hasTarget && <p className="text-sm text-text-secondary">{l('selectImage')}</p>}
        {effects.order.map((id) => {
          const effect = studio.effects.find((item) => item.id === id);
          if (!effect) return null;
          const type = effect.type;
          return (
            <SortableStudioEffect
              key={effect.id}
              effect={effect}
              title={l(type)}
              isOpen={!!expanded[type]}
              canReorder={studio.effects.length > 1}
              onDragEnd={effects.handleDragEnd}
              onMove={(direction) => moveEffect(effect.id, direction)}
              onToggle={() => setExpanded((state) => ({ ...state, [type]: !state[type] }))}
              onToggleVisibility={() => toggleVisibility(effect)}
              onRemove={() => removeEffect(effect)}
            >
              {!!expanded[type] && (
                <LookSliderKeyframes prefix={`effectStudio.effects.#${effect.id}.settings.`}>
                  <Suspense fallback={<p className="text-sm text-text-secondary">{l('loading')}</p>}>
                    {effect.type === 'kaleidoscope' ? (
                      <KaleidoscopeControls
                        settings={effect.settings}
                        onChange={(settings) => saveEffect({ ...effect, settings })}
                      />
                    ) : (
                      <CreativeEffectControls effect={effect} onChange={saveEffect} />
                    )}
                  </Suspense>
                </LookSliderKeyframes>
              )}
            </SortableStudioEffect>
          );
        })}
        {STUDIO_EFFECT_TYPES.filter((type) => !studio.effects.some((effect) => effect.type === type)).map((type) => (
          <button
            key={type}
            type="button"
            className="w-full rounded-lg bg-surface px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-card-active transition-colors disabled:opacity-30 disabled:pointer-events-none"
            disabled={!hasTarget}
            aria-label={`${l('create')}: ${l(type)}`}
            data-tooltip={l(type + 'Desc')}
            onClick={() => addEffect(type)}
          >
            <Text as="span" variant={TextVariants.title} weight={TextWeights.normal} className="truncate min-w-0">
              {l(type)}
            </Text>
            <Plus size={20} className="shrink-0 text-text-secondary" />
          </button>
        ))}
        <p className="px-1 text-xs text-text-secondary">{l('pipelineOrder')}</p>
      </Reorder.Group>
    </section>
  );
}
