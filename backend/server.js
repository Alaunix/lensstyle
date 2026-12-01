import "dotenv/config";
import express from "express";
import cors from "cors";
import admin from "firebase-admin";

const app = express();
const PORT = process.env.PORT || 4000;

if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
  throw new Error("Не заданы Firebase Admin credentials в backend/.env");
}
if (!process.env.FIREBASE_OWNER_UID) {
  throw new Error("Не задан FIREBASE_OWNER_UID — UID владельца Firebase Authentication");
}

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});

const db = admin.firestore();
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    // Allow non-browser requests (health checks, server-to-server) and configured site origins.
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
}));
app.use(express.json({ limit: "32kb" }));
app.get("/health", (_req, res) => res.status(200).json({ status: "ok", service: "lensstyle-api" }));
app.use("/api", (_req, res, next) => {
  res.set("X-Robots-Tag", "noindex, nofollow");
  next();
});
app.get("/robots.txt", (_req, res) => res.type("text/plain").send("User-agent: *\nDisallow: /\n"));

const services = [
  { id: "portrait", name: "Портретная фотосессия", description: "Индивидуальная съёмка в студии.", price: 5000 },
  { id: "love", name: "Love Story", description: "Съёмка для двоих.", price: 7000 },
  { id: "family", name: "Семейная фотосессия", description: "Съёмка для семьи.", price: 6000 },
  { id: "content", name: "Контент для соцсетей", description: "Фотографии для личного бренда.", price: 4000 },
];
app.get("/api/services", (_req, res) => res.json(services));

async function photographerOnly(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const match = header.match(/^Bearer (.+)$/);
    if (!match) return res.status(401).json({ error: "Требуется авторизация" });
    const decoded = await admin.auth().verifyIdToken(match[1]);
    if (decoded.uid !== process.env.FIREBASE_OWNER_UID) {
      return res.status(403).json({ error: "Нет доступа к кабинету фотографа" });
    }
    req.owner = decoded;
    next();
  } catch {
    return res.status(401).json({ error: "Сессия недействительна. Войдите снова." });
  }
}

app.post("/api/bookings", async (req, res) => {
  try {
    const { serviceId, style, people, date, time, fio, phone, telegram } = req.body || {};
    const service = services.find((item) => item.id === serviceId);
    if (!service || !date || !time || !fio?.trim() || !phone?.trim() || !telegram?.trim()) {
      return res.status(400).json({ error: "Заполните все обязательные поля" });
    }
    const occupied = await db.collection("bookings")
      .where("date", "==", date)
      .where("time", "==", time)
      .where("status", "in", ["NEW", "ACCEPTED"])
      .limit(1).get();
    if (!occupied.empty) return res.status(409).json({ error: "Это время уже занято. Выберите другое." });

    const booking = {
      serviceId, serviceName: service.name, price: service.price,
      style: String(style || ""), people: String(people || ""), date, time,
      fio: fio.trim(), phone: phone.trim(), telegram: telegram.trim(),
      status: "NEW", createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    const ref = await db.collection("bookings").add(booking);
    return res.status(201).json({ id: ref.id, ...booking, createdAt: new Date().toISOString() });
  } catch (error) {
    console.error("Booking creation failed:", error);
    return res.status(500).json({ error: "Не удалось создать заявку. Попробуйте позже." });
  }
});

app.patch("/api/bookings/:id", photographerOnly, async (req, res) => {
  const allowed = ["NEW", "ACCEPTED", "REJECTED", "COMPLETED"];
  const { status, date, time, fio, phone, telegram, style, people } = req.body || {};
  const patch = {};
  if (status !== undefined) {
    if (!allowed.includes(status)) return res.status(400).json({ error: "Недопустимый статус" });
    patch.status = status;
  }
  for (const key of ["date", "time", "fio", "phone", "telegram", "style", "people"]) {
    if (req.body[key] !== undefined) patch[key] = String(req.body[key]).trim();
  }
  if (!Object.keys(patch).length) return res.status(400).json({ error: "Нет данных для изменения" });
  try {
    const bookingRef = db.collection("bookings").doc(req.params.id);
    const current = await bookingRef.get();
    if (!current.exists) return res.status(404).json({ error: "Заявка не найдена" });
    const currentData = current.data();
    const nextDate = patch.date ?? currentData.date;
    const nextTime = patch.time ?? currentData.time;
    if ((patch.date !== undefined || patch.time !== undefined || patch.status === "ACCEPTED") && (patch.status ?? currentData.status) !== "REJECTED") {
      const conflict = await db.collection("bookings")
        .where("date", "==", nextDate).where("time", "==", nextTime)
        .where("status", "in", ["NEW", "ACCEPTED"]).limit(2).get();
      if (conflict.docs.some((doc) => doc.id !== req.params.id)) {
        return res.status(409).json({ error: "Это время уже занято другой заявкой" });
      }
    }
    await bookingRef.update({ ...patch, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    return res.json({ ok: true });
  } catch (error) {
    console.error("Booking update failed:", error);
    return res.status(404).json({ error: "Заявка не найдена или не удалось сохранить изменения" });
  }
});

app.delete("/api/bookings/:id", photographerOnly, async (req, res) => {
  try {
    const ref = db.collection("bookings").doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ error: "Заявка не найдена" });
    await ref.delete();
    return res.json({ ok: true });
  } catch (error) {
    console.error("Booking delete failed:", error);
    return res.status(500).json({ error: "Не удалось удалить заявку" });
  }
});

app.listen(PORT, "0.0.0.0", () => console.log(`LENS&STYLE backend: http://localhost:${PORT}`));
