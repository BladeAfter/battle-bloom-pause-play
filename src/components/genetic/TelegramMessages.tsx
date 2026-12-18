import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { queueTelegramAnnouncementFn, saveTelegramPreferencesFn, telegramAnnouncementsFn, telegramPreferencesFn } from "@/lib/telegram-messages.functions";

export function TelegramPreferences() {
  const read = useServerFn(telegramPreferencesFn);
  const save = useServerFn(saveTelegramPreferencesFn);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["telegram-preferences"], queryFn: () => read() });
  const mutation = useMutation({ mutationFn: save, onSuccess: () => client.invalidateQueries({ queryKey: ["telegram-preferences"] }) });
  const state = query.data;
  return <section className="profile-editor"><h2>Mensagens do bot oficial</h2>
    <p>Receba novidades, eventos e recompensas pelo @mutabloombot. Você pode desativar a qualquer momento.</p>
    <a href="https://t.me/mutabloombot" target="_blank" rel="noopener noreferrer">Abrir bot oficial no Telegram</a>
    {query.isPending && <p>Consultando suas preferências…</p>}
    {state && !state.linked && <p>Entre no jogo pelo bot oficial para autorizar as mensagens.</p>}
    {state && <fieldset disabled={!state.linked || mutation.isPending}>
      <label><input type="checkbox" checked={state.announcements} onChange={e => mutation.mutate({ data: { announcements: e.target.checked, reminders: state.reminders } })}/> Receber novidades, eventos e recompensas</label>
      <label><input type="checkbox" checked={state.reminders} onChange={e => mutation.mutate({ data: { announcements: state.announcements, reminders: e.target.checked } })}/> Lembrete para jogar a cada três dias</label>
    </fieldset>}
    {mutation.isSuccess && <p role="status">Preferências de mensagens salvas.</p>}
    {(query.error || mutation.error) && <p role="alert">{(query.error || mutation.error)?.message}</p>}
  </section>;
}

export function TelegramAdmin() {
  const read = useServerFn(telegramAnnouncementsFn);
  const queue = useServerFn(queueTelegramAnnouncementFn);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["telegram-announcements"], queryFn: () => read() });
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<"news" | "events">("news");
  const [schedule, setSchedule] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const mutation = useMutation({ mutationFn: queue, onSuccess: () => { setConfirmed(false); client.invalidateQueries({ queryKey: ["telegram-announcements"] }); } });
  return <section className="profile-editor"><h2>Avisos do Telegram</h2>
    <p>Envie apenas aos jogadores que autorizaram. Agendamentos são entregues na próxima execução horária.</p>
    <label>Tipo do aviso<select value={category} onChange={e => setCategory(e.target.value === "events" ? "events" : "news")}><option value="news">Novidades do jogo</option><option value="events">Eventos e recompensas</option></select></label>
    <label>Mensagem aos jogadores<textarea rows={4} maxLength={3500} value={message} onChange={e => { setMessage(e.target.value); setConfirmed(false); }}/></label>
    <label>Agendar envio (opcional)<input type="datetime-local" value={schedule} onChange={e => setSchedule(e.target.value)}/></label>
    <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> Confirmo o envio deste texto aos jogadores inscritos</label>
    <button className="primary-action" disabled={!confirmed || !message.trim() || mutation.isPending} onClick={() => mutation.mutate({ data: { message, category, scheduledAt: schedule ? new Date(schedule).toISOString() : new Date().toISOString() } })}>{mutation.isPending ? "Registrando aviso…" : schedule ? "Agendar aviso" : "Enviar aviso agora"}</button>
    {mutation.isSuccess && <p role="status">Aviso registrado. {mutation.data.delivery ? `${mutation.data.delivery.sent} enviados, ${mutation.data.delivery.failed} não entregues nesta execução.` : "Aguardando execução agendada."}</p>}
    {(query.error || mutation.error) && <p role="alert">{(query.error || mutation.error)?.message}</p>}
    <h3>Últimos avisos</h3>{query.data?.map(item => <article key={item.id}><p>{item.message}</p><small>{new Date(item.scheduled_at).toLocaleString("pt-BR")}</small></article>)}
  </section>;
}