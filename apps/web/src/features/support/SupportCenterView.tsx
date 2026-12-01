import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface KnowledgeArticle {
  id: string;
  slug: string;
  category: string;
  sourceType: string;
  title: string;
  titleHi: string;
  titleMr: string;
  body: string;
  bodyHi: string;
  bodyMr: string;
}

interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  resolutionSummary: string | null;
  messages: Array<{ id: string; body: string; createdAt: string }>;
}

export function SupportCenterView({
  workshopId,
  canResolve = false,
}: {
  workshopId?: string;
  canResolve?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Workshop Equipment Support');
  const [description, setDescription] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const lang = i18n.language;
  const pickText = (en: string, hi: string, mr: string) =>
    lang === 'hi' ? hi : lang === 'mr' ? mr : en;

  const kbQuery = useQuery<{ articles: KnowledgeArticle[] }>({
    queryKey: ['knowledge', search],
    queryFn: () =>
      apiFetch(
        `/knowledge/articles${search ? `?q=${encodeURIComponent(search)}` : ''}`,
      ),
  });

  const ticketsQuery = useQuery<{ tickets: SupportTicket[] }>({
    queryKey: ['support', 'tickets'],
    queryFn: () => apiFetch('/support/tickets'),
  });

  const createTicketMutation = useMutation({
    mutationFn: () =>
      apiFetch('/support/tickets', {
        method: 'POST',
        body: JSON.stringify({
          workshopId,
          subject,
          category,
          description,
          clientOperationId: `tkt-${crypto.randomUUID()}`,
        }),
      }),
    onSuccess: () => {
      setSubject('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['support', 'tickets'] });
    },
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      apiFetch(`/support/tickets/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['support', 'tickets'] }),
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, summary }: { id: string; summary: string }) =>
      apiFetch(`/support/tickets/${id}/transition`, {
        method: 'POST',
        body: JSON.stringify({
          status: 'RESOLVED',
          resolutionSummary: summary,
        }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['support', 'tickets'] }),
  });

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
        <div className="flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-brand-orange" />
          <h1 className="text-lg font-bold text-brand-charcoal">
            {t('supportCenter.title')}
          </h1>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('supportCenter.kbTitle')}
            className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-md"
          />
        </div>
      </div>

      {/* Knowledge Base Results */}
      {kbQuery.isLoading ? (
        <LoadingState label={t('common.loading')} />
      ) : (
        <div className="space-y-2">
          {kbQuery.data?.articles.map((a) => (
            <div
              key={a.id}
              className="bg-white rounded-lg border border-gray-200 p-3.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-brand-charcoal">
                  {pickText(a.title, a.titleHi, a.titleMr)}
                </span>
                <span className="px-2 py-0.5 rounded bg-gray-100 text-[10px] font-semibold text-gray-700">
                  {a.sourceType === 'VERIFIED_GUIDANCE'
                    ? 'Program Guidance'
                    : 'Demo Educational'}
                </span>
              </div>
              <p className="text-gray-600">
                {pickText(a.body, a.bodyHi, a.bodyMr)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Raise Support Ticket (Mechanics) */}
      {workshopId && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-brand-charcoal">
            {t('supportCenter.newTicket')}
          </h2>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Ticket subject"
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          >
            <option>Workshop Equipment Support</option>
            <option>Tyre Fitment Guidance</option>
            <option>Referral Assistance</option>
            <option>Dealer Connectivity</option>
            <option>Warranty Guidance</option>
            <option>Account Assistance</option>
          </select>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your issue..."
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          />
          <button
            type="button"
            disabled={!subject || !description || createTicketMutation.isPending}
            onClick={() => createTicketMutation.mutate()}
            className="min-h-[44px] px-4 py-2 bg-brand-orange text-white font-semibold rounded-md disabled:opacity-50"
          >
            {createTicketMutation.isPending ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      )}

      {/* Ticket List */}
      {ticketsQuery.isLoading ? (
        <LoadingState label="Loading support tickets..." />
      ) : ticketsQuery.isError ? (
        <ErrorState message={(ticketsQuery.error as Error).message} />
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-brand-charcoal">
            {t('supportCenter.ticketsTitle')} (
            {ticketsQuery.data?.tickets.length ?? 0})
          </h2>
          {ticketsQuery.data?.tickets.map((tk) => (
            <div
              key={tk.id}
              className="border border-gray-200 rounded-md p-3 text-xs space-y-2"
            >
              <div className="flex justify-between font-semibold text-brand-charcoal">
                <span>
                  {tk.ticketNumber} · {tk.subject}
                </span>
                <span className="px-2 py-0.5 rounded bg-orange-50 text-brand-orange">
                  {tk.status}
                </span>
              </div>
              <div className="space-y-1 bg-gray-50 p-2 rounded">
                {tk.messages.map((m) => (
                  <p key={m.id} className="text-gray-700">
                    • {m.body}
                  </p>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={replyText[tk.id] ?? ''}
                  onChange={(e) =>
                    setReplyText((p) => ({ ...p, [tk.id]: e.target.value }))
                  }
                  placeholder="Write a reply..."
                  className="flex-1 min-w-[160px] border border-gray-300 rounded px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    const body = replyText[tk.id]?.trim();
                    if (!body) return;
                    replyMutation.mutate({ id: tk.id, body });
                    setReplyText((p) => ({ ...p, [tk.id]: '' }));
                  }}
                  className="px-3 py-1.5 bg-brand-charcoal text-white rounded font-semibold"
                >
                  Reply
                </button>
                {canResolve && tk.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() =>
                      resolveMutation.mutate({
                        id: tk.id,
                        summary: replyText[tk.id]?.trim() || 'Resolved by support team',
                      })
                    }
                    className="px-3 py-1.5 bg-emerald-700 text-white rounded font-semibold"
                  >
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
