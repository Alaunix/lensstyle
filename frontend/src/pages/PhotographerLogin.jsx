import { useState } from "react";
import { Button, Input } from "../components/UI";

export default function PhotographerLogin({ onLogin, onBack, error, loading }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const submit = (event) => {
    event.preventDefault();
    onLogin(email.trim(), password);
  };

  return <section className="mx-auto max-w-md">
    <p className="text-xs font-bold tracking-[0.3em] text-red-500">ЗАКРЫТЫЙ ДОСТУП</p>
    <h1 className="mt-3 text-4xl font-black">Вход фотографа</h1>
    <p className="mt-3 text-sm text-zinc-400">Войти в кабинет может только владелец сайта.</p>
    <form onSubmit={submit} className="mt-8 grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <label className="grid gap-2 text-sm text-zinc-300">Email<Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@example.com" /></label>
      <label className="grid gap-2 text-sm text-zinc-300">Пароль<Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль" /></label>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <Button type="submit" disabled={loading}>{loading ? "Входим…" : "Войти"}</Button>
      <Button type="button" secondary onClick={onBack}>На главную</Button>
    </form>
  </section>;
}
