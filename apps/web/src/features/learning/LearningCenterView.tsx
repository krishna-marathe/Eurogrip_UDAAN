import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface LearningModule {
  id: string;
  code: string;
  title: string;
  titleHi: string;
  titleMr: string;
  description: string;
  descriptionHi: string;
  descriptionMr: string;
  difficulty: string;
  estimatedMinutes: number;
  isRequiredFor: string | null;
  lessons: Array<{
    id: string;
    sortOrder: number;
    title: string;
    titleHi: string;
    titleMr: string;
    content: string;
    contentHi: string;
    contentMr: string;
  }>;
  questions: Array<{
    id: string;
    sortOrder: number;
    prompt: string;
    promptHi: string;
    promptMr: string;
    options: string[];
    optionsHi: string[];
    optionsMr: string[];
  }>;
}

interface ProgressRecord {
  moduleId: string;
  completedCount: number;
  totalLessons: number;
  isCompleted: boolean;
}

export function LearningCenterView({ workshopId }: { workshopId: string }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [activeModId, setActiveModId] = useState<string>('');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<{
    scorePct: number;
    passed: boolean;
    note: string;
  } | null>(null);

  const lang = i18n.language;
  const pickText = (en: string, hi: string, mr: string) =>
    lang === 'hi' ? hi : lang === 'mr' ? mr : en;
  const pickArr = (en: string[], hi: string[], mr: string[]) =>
    lang === 'hi' ? hi : lang === 'mr' ? mr : en;

  const modulesQuery = useQuery<{
    modules: LearningModule[];
    progress: ProgressRecord[];
  }>({
    queryKey: ['learning', 'modules', workshopId],
    queryFn: () => apiFetch(`/learning/modules?workshopId=${workshopId}`),
  });

  const progressMutation = useMutation({
    mutationFn: ({ moduleId, count }: { moduleId: string; count: number }) =>
      apiFetch(`/learning/modules/${moduleId}/progress`, {
        method: 'POST',
        body: JSON.stringify({ workshopId, completedCount: count }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['learning', 'modules', workshopId] }),
  });

  const quizMutation = useMutation({
    mutationFn: ({ moduleId, ans }: { moduleId: string; ans: number[] }) =>
      apiFetch<{ scorePct: number; passed: boolean; note: string }>(
        `/learning/modules/${moduleId}/quiz`,
        {
          method: 'POST',
          body: JSON.stringify({ workshopId, answers: ans }),
        },
      ),
    onSuccess: (res) => {
      setQuizResult(res);
      queryClient.invalidateQueries({ queryKey: ['learning', 'modules', workshopId] });
    },
  });

  if (modulesQuery.isLoading) return <LoadingState label={t('common.loading')} />;
  if (modulesQuery.isError)
    return (
      <ErrorState
        message={(modulesQuery.error as Error).message}
        onRetry={() => modulesQuery.refetch()}
      />
    );

  const modules = modulesQuery.data?.modules ?? [];
  const progressMap = new Map(
    (modulesQuery.data?.progress ?? []).map((p) => [p.moduleId, p]),
  );
  const activeMod = modules.find((m) => m.id === activeModId) ?? modules[0];

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-brand-orange" />
          <h1 className="text-lg font-bold text-brand-charcoal">
            {t('learning.title')}
          </h1>
        </div>
        <p className="text-xs text-gray-600 mt-1">{t('learning.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {modules.map((m) => {
          const prog = progressMap.get(m.id);
          const isSelected = activeMod?.id === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setActiveModId(m.id);
                setAnswers({});
                setQuizResult(null);
              }}
              className={`text-left p-4 rounded-lg border transition ${
                isSelected
                  ? 'border-brand-orange bg-orange-50/40'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase text-brand-orange">
                    {m.difficulty} · {m.estimatedMinutes} min
                    {m.isRequiredFor ? ` · Required for ${m.isRequiredFor}` : ''}
                  </span>
                  <h2 className="text-sm font-semibold text-brand-charcoal mt-0.5">
                    {pickText(m.title, m.titleHi, m.titleMr)}
                  </h2>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {pickText(m.description, m.descriptionHi, m.descriptionMr)}
                  </p>
                </div>
                {prog?.isCompleted && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('learning.passed')}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {activeMod && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-4">
          <h3 className="text-base font-bold text-brand-charcoal">
            {pickText(activeMod.title, activeMod.titleHi, activeMod.titleMr)}
          </h3>

          <div className="space-y-3">
            {activeMod.lessons.map((l, idx) => (
              <div
                key={l.id}
                className="p-3 rounded-md bg-gray-50 border border-gray-200 space-y-2"
              >
                <div className="text-xs font-semibold text-brand-charcoal">
                  Lesson {idx + 1}: {pickText(l.title, l.titleHi, l.titleMr)}
                </div>
                <p className="text-xs text-gray-700 leading-relaxed">
                  {pickText(l.content, l.contentHi, l.contentMr)}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    progressMutation.mutate({
                      moduleId: activeMod.id,
                      count: idx + 1,
                    })
                  }
                  className="text-xs font-semibold text-brand-orange hover:underline"
                >
                  {t('learning.startLesson')}
                </button>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-200 pt-4 space-y-3">
            <h4 className="text-sm font-semibold text-brand-charcoal">
              Knowledge Check
            </h4>
            {activeMod.questions.map((q, qIdx) => {
              const opts = pickArr(q.options, q.optionsHi, q.optionsMr);
              return (
                <fieldset key={q.id} className="space-y-1.5 text-xs">
                  <legend className="font-medium text-brand-charcoal">
                    {qIdx + 1}. {pickText(q.prompt, q.promptHi, q.promptMr)}
                  </legend>
                  <div className="space-y-1">
                    {opts.map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        className="flex items-center gap-2 p-2 rounded border border-gray-200 cursor-pointer hover:bg-gray-50"
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={answers[qIdx] === optIdx}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                          }
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}

            <button
              type="button"
              disabled={
                quizMutation.isPending ||
                Object.keys(answers).length < activeMod.questions.length
              }
              onClick={() =>
                quizMutation.mutate({
                  moduleId: activeMod.id,
                  ans: activeMod.questions.map((_, i) => answers[i] ?? 0),
                })
              }
              className="min-h-[44px] px-4 py-2 bg-brand-orange text-white text-xs font-semibold rounded-md hover:bg-orange-700 disabled:opacity-50"
            >
              {quizMutation.isPending ? 'Grading...' : t('learning.submitQuiz')}
            </button>

            {quizResult && (
              <div
                className={`p-3 rounded-md border text-xs ${
                  quizResult.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <strong>
                  Score: {quizResult.scorePct}% —{' '}
                  {quizResult.passed ? t('learning.passed') : t('learning.needsRetry')}
                </strong>
                <p className="mt-1">{quizResult.note}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
