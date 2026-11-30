import assert from "node:assert/strict";
import { app } from "../app.js";
import { seedDatabase } from "../db/seed.js";

async function runVerification() {
  seedDatabase({ reset: true });

  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not bind test server.");
  }
  const base = `http://127.0.0.1:${address.port}`;

  async function req(path: string, init: RequestInit = {}, token?: string) {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${base}${path}`, { ...init, headers });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  }

  try {
    // 1. Healthcheck
    const health = await req("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    // 2. Public landing appointment inquiry
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const pubAppt = await req("/api/appointments", {
      method: "POST",
      body: JSON.stringify({ name: "Judge Tester", email: "judge@example.com", date: tomorrow }),
    });
    assert.equal(pubAppt.status, 201);
    assert.ok(pubAppt.data.reference);

    // 3. Unauthenticated access rejected
    const unauth = await req("/api/workspace");
    assert.equal(unauth.status, 401);

    // 4. Sign up & Sign in with hashed password
    const signup = await req("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        name: "Sita Devi",
        email: "sita@example.com",
        password: "StrongPassword123",
        role: "patient",
      }),
    });
    assert.equal(signup.status, 201);
    assert.ok(signup.data.token);

    const badSignin = await req("/api/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email: "sita@example.com", password: "WrongPassword" }),
    });
    assert.equal(badSignin.status, 401);

    const goodSignin = await req("/api/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email: "sita@example.com", password: "StrongPassword123" }),
    });
    assert.equal(goodSignin.status, 200);

    // 5. Demo Patient login & RBAC guard on Doctor routes
    const patientDemo = await req("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({ role: "patient" }),
    });
    assert.equal(patientDemo.status, 200);
    const patientToken = patientDemo.data.token as string;

    const patientWorkspace = await req("/api/workspace", {}, patientToken);
    assert.equal(patientWorkspace.status, 200);
    assert.equal(patientWorkspace.data.consultations.length, 0); // Patient never receives doctor consultation queue
    assert.ok(patientWorkspace.data.doses.length >= 4);

    const forbiddenConsults = await req("/api/consultations", {}, patientToken);
    assert.equal(forbiddenConsults.status, 403);

    // 6. Patient marks dose taken -> persists in DB
    const doseUpdate = await req(
      "/api/doses/dose-2/status",
      { method: "PATCH", body: JSON.stringify({ status: "taken", viaVoice: true }) },
      patientToken,
    );
    assert.equal(doseUpdate.status, 200);
    assert.equal(doseUpdate.data.dose.status, "taken");

    // 7. Patient marks notification read & simulates incoming notification
    const notifRead = await req("/api/notifications/notif-1/read", { method: "PATCH" }, patientToken);
    assert.equal(notifRead.status, 200);
    const notifSim = await req(
      "/api/patients/pat-asha/notifications/simulate",
      { method: "POST", body: JSON.stringify({ kind: "upcoming" }) },
      patientToken,
    );
    assert.equal(notifSim.status, 201);

    // 8. Patient books open doctor slot -> updates slot, issues OPD token, creates notification
    const doctorsRes = await req("/api/doctors?department=General%20Medicine", {}, patientToken);
    assert.equal(doctorsRes.status, 200);
    assert.equal(doctorsRes.data.doctors.length, 1);

    const bookingRes = await req(
      "/api/bookings",
      {
        method: "POST",
        body: JSON.stringify({
          doctorId: "doc-kulkarni",
          patientId: "pat-asha",
          date: new Date().toISOString().slice(0, 10),
          time: "15:00",
          reason: "E2E Verification checkup",
        }),
      },
      patientToken,
    );
    // Note: clinicToday in Asia/Kolkata may be today or +1 relative to UTC, so inspect doctor's first open slot date
    if (bookingRes.status !== 201) {
      const docSlotsByDate = doctorsRes.data.doctors[0].slotsByDate as Record<string, Array<{ time: string; status: string }>>;
      const [firstDate, slots] = Object.entries(docSlotsByDate)[0];
      const openSlot = slots.find(s => s.status === "open")!;
      const retryBook = await req(
        "/api/bookings",
        {
          method: "POST",
          body: JSON.stringify({
            doctorId: "doc-kulkarni",
            patientId: "pat-asha",
            date: firstDate,
            time: openSlot.time,
            reason: "E2E Verification checkup",
          }),
        },
        patientToken,
      );
      assert.equal(retryBook.status, 201);
      assert.ok(retryBook.data.opdToken.tokenNumber.startsWith("OPD-"));
    }

    // 9. Patient adds symptom update -> persists in history
    const sympRes = await req(
      "/api/patients/pat-asha/history/symptoms",
      { method: "POST", body: JSON.stringify({ summary: "Mild evening fatigue after walk" }) },
      patientToken,
    );
    assert.equal(sympRes.status, 201);

    // 10. Doctor login & clinical workflow (queue, bilingual translate, OCR, approve prescription fan-out)
    const doctorDemo = await req("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({ role: "doctor" }),
    });
    assert.equal(doctorDemo.status, 200);
    const doctorToken = doctorDemo.data.token as string;

    const docConsults = await req("/api/consultations", {}, doctorToken);
    assert.equal(docConsults.status, 200);
    assert.ok(docConsults.data.consultations.length >= 2);

    const transRes = await req(
      "/api/voice/translate",
      { method: "POST", body: JSON.stringify({ text: "Check fasting sugar", fromLang: "en", toLang: "hi" }) },
      doctorToken,
    );
    assert.equal(transRes.status, 200);
    assert.ok(transRes.data.translatedText.length > 0);

    const ocrRes = await req(
      "/api/ocr/prescription",
      { method: "POST", body: JSON.stringify({ hintText: "Paracetamol 650mg" }) },
      doctorToken,
    );
    assert.equal(ocrRes.status, 200);
    assert.ok(ocrRes.data.candidates.length >= 2);

    const padRes = await req(
      "/api/pad-drafts",
      {
        method: "POST",
        body: JSON.stringify({
          patientId: "pat-asha",
          doctorId: "doc-kulkarni",
          imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
          notes: "Draft test",
          extracted: ocrRes.data.candidates,
        }),
      },
      doctorToken,
    );
    assert.equal(padRes.status, 201);

    // 10b. Pharmacogenomics & clinical safety check
    const pgxAlertRes = await req(
      "/api/prescriptions/safety-check",
      {
        method: "POST",
        body: JSON.stringify({
          patientId: "pat-asha",
          medicines: [
            { medicineName: "Carbamazepine", strength: "200 mg" },
            { medicineName: "Amoxicillin", strength: "500 mg" },
          ],
        }),
      },
      doctorToken,
    );
    assert.equal(pgxAlertRes.status, 200);
    assert.equal(pgxAlertRes.data.safe, false);
    assert.ok(pgxAlertRes.data.alerts.some((a: { category: string }) => a.category === "pharmacogenomics"));
    assert.ok(pgxAlertRes.data.alerts.some((a: { category: string }) => a.category === "allergy"));

    const safeCheckRes = await req(
      "/api/prescriptions/safety-check",
      {
        method: "POST",
        body: JSON.stringify({
          patientId: "pat-asha",
          medicines: [{ medicineName: "Paracetamol", strength: "650 mg" }],
        }),
      },
      doctorToken,
    );
    assert.equal(safeCheckRes.status, 200);
    assert.equal(safeCheckRes.data.safe, true);

    const rxRes = await req(
      "/api/prescriptions",
      {
        method: "POST",
        body: JSON.stringify({
          patientId: "pat-asha",
          doctorId: "doc-kulkarni",
          medicines: [
            {
              medicineName: "Paracetamol",
              strength: "650 mg",
              dosage: "1 tablet",
              frequency: "Once daily",
              timingSlot: "afternoon",
              scheduledTime: "14:00",
              durationDays: 5,
              instructions: "After lunch if fever",
            },
          ],
          clinicianNotes: "E2E prescribed",
          source: "doctor-workspace",
        }),
      },
      doctorToken,
    );
    assert.equal(rxRes.status, 201);
    assert.equal(rxRes.data.doses.length, 1);

    // Verify new prescription dose synced to patient doses!
    const dosesAfter = await req("/api/patients/pat-asha/doses", {}, patientToken);
    assert.equal(dosesAfter.status, 200);
    assert.ok(dosesAfter.data.doses.some((d: { medicineName: string }) => d.medicineName === "Paracetamol"));

    // 11. Reset demo database back to clean seeded state
    const resetRes = await req("/api/demo/reset", { method: "POST" }, doctorToken);
    assert.equal(resetRes.status, 200);

    console.log("ALL E2E API VERIFICATION CHECKS PASSED!");
  } finally {
    server.close();
  }
}

runVerification().catch(err => {
  console.error("E2E verification failed:", err);
  process.exit(1);
});
