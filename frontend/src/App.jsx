import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import Header from "./components/Header";
import Home from "./pages/Home";
import Services from "./pages/Services";
import Quiz from "./pages/Quiz";
import DatePage from "./pages/Date";
import Contacts from "./pages/Contacts";
import Confirm from "./pages/Confirm";
import Success from "./pages/Success";
import Photographer from "./pages/Photographer";
import PhotographerLogin from "./pages/PhotographerLogin";
import { auth, db } from "./firebase";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000";
const OWNER_UID = import.meta.env.VITE_PHOTOGRAPHER_UID;
const initialBooking = { serviceId: "", serviceName: "", price: 0, style: "", people: "", date: "", time: "", fio: "", phone: "", telegram: "" };

export default function App() {
  const [page, setPage] = useState("home");
  const [services, setServices] = useState([]);
  const [booking, setBooking] = useState(initialBooking);
  const [quizStep, setQuizStep] = useState(1);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/services`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then(setServices).catch(() => setError("Не удалось загрузить услуги"));
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (nextUser) => {
    if (nextUser && OWNER_UID && nextUser.uid === OWNER_UID) {
      setUser(nextUser);
    } else {
      if (nextUser) await signOut(auth);
      setUser(null);
      setBookings([]);
    }
  }), []);

  useEffect(() => {
    if (!user || page !== "photographer") return;
    console.log("Firebase project:", import.meta.env.VITE_FIREBASE_PROJECT_ID);
    console.log("Logged user UID:", user?.uid);
    console.log("Configured owner UID:", OWNER_UID);
    const q = query(collection(db, "bookings"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setBookings(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.().toISOString() || null })));
      setError("");
    }, (err) => {
      console.error(err);
      setError("Не удалось загрузить заявки. Проверьте Firebase Security Rules.");
    });
    return unsubscribe;
  }, [user, page]);

  const go = (next) => { setPage(next); setError(""); window.scrollTo(0, 0); };
  const chooseService = (service) => { setBooking({ ...initialBooking, serviceId: service.id, serviceName: service.name, price: service.price }); setQuizStep(1); go("quiz"); };

  const createBooking = async () => {
    try {
      const response = await fetch(`${API}/api/bookings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(booking) });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Ошибка бронирования"); return; }
      setBooking(initialBooking);
      go("success");
    } catch { setError("Не удалось связаться с сервером. Попробуйте позже."); }
  };

  const login = async (email, password) => {
    setAuthLoading(true); setAuthError("");
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      if (!OWNER_UID || credential.user.uid !== OWNER_UID) {
        await signOut(auth);
        setAuthError("Этому аккаунту не разрешён доступ к кабинету.");
        return;
      }
      go("photographer");
    } catch (err) {
      setAuthError(err.code === "auth/invalid-credential" ? "Неверный email или пароль." : "Не удалось выполнить вход. Проверьте настройки Firebase.");
    } finally { setAuthLoading(false); }
  };

  const ownerRequest = async (url, options = {}) => {
    if (!user) return false;
    const token = await user.getIdToken();
    const response = await fetch(`${API}${url}`, { ...options, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Не удалось выполнить действие");
    return true;
  };

  const updateBooking = async (id, patch) => {
    setBusyId(id); setError("");
    try { await ownerRequest(`/api/bookings/${id}`, { method: "PATCH", body: JSON.stringify(patch) }); return true; }
    catch (err) { setError(err.message); return false; }
    finally { setBusyId(null); }
  };

  const deleteBooking = async (id) => {
    if (!window.confirm("Удалить эту заявку без возможности восстановления?")) return;
    setBusyId(id); setError("");
    try { await ownerRequest(`/api/bookings/${id}`, { method: "DELETE" }); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  };

  const logout = async () => { await signOut(auth); setBookings([]); go("home"); };

  return <div className="min-h-screen bg-zinc-950 text-white"><Header go={go} login={() => { setAuthError(""); go(user ? "photographer" : "login"); }} /><main className="mx-auto max-w-6xl px-5 py-12">
    {error && <div role="alert" className="mb-6 rounded-xl border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">{error}</div>}
    {page === "home" && <Home go={go} />}
    {page === "services" && <Services services={services} chooseService={chooseService} />}
    {page === "quiz" && <Quiz booking={booking} setBooking={setBooking} quizStep={quizStep} setQuizStep={setQuizStep} go={go} />}
    {page === "date" && <DatePage booking={booking} setBooking={setBooking} go={go} />}
    {page === "contacts" && <Contacts booking={booking} setBooking={setBooking} go={go} />}
    {page === "confirm" && <Confirm booking={booking} createBooking={createBooking} />}
    {page === "success" && <Success go={go} />}
    {page === "login" && <PhotographerLogin onLogin={login} onBack={() => go("home")} error={authError} loading={authLoading} />}
    {page === "photographer" && (user ? <Photographer bookings={bookings} updateBooking={updateBooking} deleteBooking={deleteBooking} logout={logout} busyId={busyId} /> : <PhotographerLogin onLogin={login} onBack={() => go("home")} error={authError} loading={authLoading} />)}
  </main></div>;
}
