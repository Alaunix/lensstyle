import { useState } from "react";
import { Button, Input } from "../components/UI";

const statusLabels = { NEW: "Новая", ACCEPTED: "Принята", REJECTED: "Отклонена", COMPLETED: "Завершена" };

export default function Photographer({ bookings, updateBooking, deleteBooking, logout, busyId }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({});
  const beginEdit = (item) => { setEditing(item.id); setDraft({ fio: item.fio || "", phone: item.phone || "", telegram: item.telegram || "", date: item.date || "", time: item.time || "", style: item.style || "", people: item.people || "" }); };
  const save = async (id) => { const ok = await updateBooking(id, draft); if (ok) setEditing(null); };

  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-[0.3em] text-red-500">OWNER PANEL</p><h1 className="mt-3 text-4xl font-black">Заявки на съёмку</h1><p className="mt-2 text-sm text-zinc-400">Всего заявок: {bookings.length}</p></div><Button secondary onClick={logout}>Выйти</Button></div>
    <div className="mt-8 grid gap-4">
      {bookings.length === 0 && <p className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-500">Заявок пока нет.</p>}
      {bookings.map((item) => <article key={item.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><div className="flex flex-wrap items-center gap-3"><h2 className="text-lg font-bold">{item.serviceName}</h2><span className="rounded-full border border-zinc-700 px-3 py-1 text-xs text-zinc-300">{statusLabels[item.status] || item.status}</span></div><p className="mt-2 text-sm text-zinc-400">{item.date} · {item.time} · {(item.price || 0).toLocaleString("ru-RU")} ₽</p><p className="mt-2">{item.fio}</p><p className="mt-1 text-sm text-zinc-400">{item.phone} · {item.telegram}</p><p className="mt-2 text-xs text-zinc-500">Стиль: {item.style || "—"} · Участники: {item.people || "—"}</p></div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Статус заявки" value={item.status} disabled={busyId === item.id} onChange={(e) => updateBooking(item.id, { status: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm"><option value="NEW">Новая</option><option value="ACCEPTED">Принята</option><option value="REJECTED">Отклонена</option><option value="COMPLETED">Завершена</option></select>
            <Button secondary onClick={() => beginEdit(item)}>Изменить</Button>
            <Button secondary onClick={() => deleteBooking(item.id)}>Удалить</Button>
          </div>
        </div>
        {editing === item.id && <div className="mt-5 grid gap-3 border-t border-zinc-800 pt-5 md:grid-cols-2">
          <Input aria-label="ФИО" value={draft.fio} onChange={(e) => setDraft({ ...draft, fio: e.target.value })} placeholder="ФИО" />
          <Input aria-label="Телефон" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="Телефон" />
          <Input aria-label="Telegram" value={draft.telegram} onChange={(e) => setDraft({ ...draft, telegram: e.target.value })} placeholder="Telegram" />
          <Input aria-label="Дата" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          <Input aria-label="Время" type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
          <Input aria-label="Стиль" value={draft.style} onChange={(e) => setDraft({ ...draft, style: e.target.value })} placeholder="Стиль" />
          <Input aria-label="Количество участников" value={draft.people} onChange={(e) => setDraft({ ...draft, people: e.target.value })} placeholder="Количество участников" />
          <div className="flex gap-2"><Button onClick={() => save(item.id)}>Сохранить</Button><Button secondary onClick={() => setEditing(null)}>Отмена</Button></div>
        </div>}
      </article>)}
    </div>
  </section>;
}
