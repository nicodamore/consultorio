import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const prisma = new PrismaClient();

// Helper: fecha de hoy a una hora específica
function hoy(hora: number, min = 0): Date {
  const d = new Date();
  d.setHours(hora, min, 0, 0);
  return d;
}

// Helper: fecha pasada (hace N días a una hora)
function haceDias(n: number, hora: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hora, 0, 0, 0);
  return d;
}

async function main() {
  // Limpiar en orden por FK
  await prisma.payment.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();

  // ── Usuarios (con contraseña lista para poder loguear de inmediato) ──
  const adminPass = await bcrypt.hash("admin1234", 12);
  await prisma.user.create({
    data: {
      name: "Administrador",
      email: "admin@consultorio.com",
      role: "admin",
      passwordHash: adminPass,
      emailVerifiedAt: new Date(),
    },
  });
  await prisma.user.create({
    data: {
      name: "Dra. González",
      email: "doctora@consultorio.com",
      role: "doctora",
      passwordHash: await bcrypt.hash("doctora1234", 12),
      emailVerifiedAt: new Date(),
    },
  });
  console.log("\n✅ Login listo:");
  console.log("   ADMIN   → admin@consultorio.com / admin1234");
  console.log("   DOCTORA → doctora@consultorio.com / doctora1234\n");

  // ── Pacientes ──
  // Ana: paciente normal con alerta médica
  const ana = await prisma.patient.create({
    data: {
      firstName: "Ana",
      lastName: "López",
      phone: "11-3333-4444",
      medicalAlert: "Alérgica a penicilina",
    },
  });

  // Juan: paciente problemático (falta seguido)
  const juan = await prisma.patient.create({
    data: { firstName: "Juan", lastName: "Pérez", phone: "11-5555-6666" },
  });

  // Marta: paciente regular
  const marta = await prisma.patient.create({
    data: { firstName: "Marta", lastName: "Díaz", phone: "11-7777-8888" },
  });

  // Carlos: paciente nuevo
  const carlos = await prisma.patient.create({
    data: { firstName: "Carlos", lastName: "Ruiz", phone: "11-9999-0000" },
  });

  // Laura: paciente con turno cancelado
  const laura = await prisma.patient.create({
    data: { firstName: "Laura", lastName: "Fernández", phone: "11-2222-1111" },
  });

  // ── Turnos de HOY ──
  // Esto crea un escenario real:
  // 09:00 Ana     → ya atendida
  // 10:00 Juan    → confirmado, esperando
  // 11:00-15:00   → HUECO (4 horas libres)
  // 12:00 Laura   → cancelado (no cuenta como ocupado)
  // 15:00 Marta   → pendiente (no confirmó)
  // 16:30 Carlos  → pendiente

  await prisma.appointment.createMany({
    data: [
      {
        patientId: ana.id,
        start: hoy(9, 0),
        durationMin: 30,
        status: "atendido",
        reason: "Control semestral",
      },
      {
        patientId: juan.id,
        start: hoy(10, 0),
        durationMin: 60,
        status: "confirmado",
        reason: "Limpieza + fluorización",
      },
      {
        patientId: laura.id,
        start: hoy(12, 0),
        durationMin: 30,
        status: "cancelado",
        reason: "Consulta dolor muela",
      },
      {
        patientId: marta.id,
        start: hoy(15, 0),
        durationMin: 45,
        status: "pendiente",
        reason: "Extracción tercer molar",
      },
      {
        patientId: carlos.id,
        start: hoy(16, 30),
        durationMin: 30,
        status: "pendiente",
        reason: "Primera consulta",
      },
    ],
  });

  // ── Ausencias históricas de Juan (activan la alerta de 2+) ──
  await prisma.appointment.createMany({
    data: [
      {
        patientId: juan.id,
        start: haceDias(7, 10),
        durationMin: 30,
        status: "ausente",
        reason: "Limpieza",
      },
      {
        patientId: juan.id,
        start: haceDias(21, 14),
        durationMin: 30,
        status: "ausente",
        reason: "Control",
      },
      {
        patientId: juan.id,
        start: haceDias(45, 11),
        durationMin: 30,
        status: "ausente",
        reason: "Empaste",
      },
    ],
  });

  // ── Pagos de hoy ──
  await prisma.payment.createMany({
    data: [
      { patientId: ana.id, amount: 15000, method: "efectivo", date: hoy(9, 30) },
      { patientId: ana.id, amount: 8500, method: "transferencia", date: hoy(9, 35) },
    ],
  });

  // ── Turnos de esta semana y próximas (para vistas semanal/mensual) ──
  function enDias(n: number, hora: number, min = 0): Date {
    const d = new Date();
    d.setDate(d.getDate() + n);
    d.setHours(hora, min, 0, 0);
    return d;
  }

  await prisma.appointment.createMany({
    data: [
      // Mañana
      { patientId: marta.id,  start: enDias(1, 9, 0),   durationMin: 30, status: "confirmado", reason: "Revisión post-extracción" },
      { patientId: carlos.id, start: enDias(1, 10, 30),  durationMin: 45, status: "pendiente",  reason: "Ortodoncia consulta" },
      { patientId: ana.id,    start: enDias(1, 14, 0),   durationMin: 30, status: "pendiente",  reason: "Empaste" },

      // Pasado mañana
      { patientId: juan.id,   start: enDias(2, 9, 0),   durationMin: 60, status: "pendiente",  reason: "Endodoncia" },
      { patientId: laura.id,  start: enDias(2, 11, 0),  durationMin: 30, status: "confirmado", reason: "Limpieza" },

      // +3 días
      { patientId: ana.id,    start: enDias(3, 10, 0),  durationMin: 30, status: "pendiente",  reason: "Control" },
      { patientId: marta.id,  start: enDias(3, 15, 0),  durationMin: 45, status: "pendiente",  reason: "Prótesis prueba" },

      // +5 días
      { patientId: carlos.id, start: enDias(5, 9, 0),   durationMin: 30, status: "pendiente",  reason: "Radiografía panorámica" },
      { patientId: juan.id,   start: enDias(5, 11, 0),  durationMin: 60, status: "pendiente",  reason: "Limpieza profunda" },

      // Semana que viene
      { patientId: ana.id,    start: enDias(7, 9, 0),   durationMin: 30, status: "pendiente",  reason: "Control empaste" },
      { patientId: laura.id,  start: enDias(8, 10, 0),  durationMin: 45, status: "pendiente",  reason: "Extracción" },
      { patientId: marta.id,  start: enDias(9, 14, 0),  durationMin: 30, status: "pendiente",  reason: "Consulta" },
      { patientId: carlos.id, start: enDias(10, 16, 0), durationMin: 30, status: "pendiente",  reason: "Ortodoncia ajuste" },

      // +2 semanas
      { patientId: juan.id,   start: enDias(14, 10, 0), durationMin: 45, status: "pendiente",  reason: "Control endodoncia" },
      { patientId: ana.id,    start: enDias(15, 9, 0),  durationMin: 30, status: "pendiente",  reason: "Blanqueamiento" },
      { patientId: marta.id,  start: enDias(16, 11, 0), durationMin: 60, status: "pendiente",  reason: "Prótesis colocación" },

      // Semana pasada (atendidos — se ven en mensual)
      { patientId: laura.id,  start: enDias(-2, 9, 0),  durationMin: 30, status: "atendido",   reason: "Control" },
      { patientId: carlos.id, start: enDias(-3, 14, 0), durationMin: 45, status: "atendido",   reason: "Empaste molar" },
      { patientId: marta.id,  start: enDias(-5, 10, 0), durationMin: 30, status: "atendido",   reason: "Limpieza" },
    ],
  });

  console.log("✅ Seed completo. Escenarios cargados:");
  console.log("   - 5 pacientes (1 con alerta médica)");
  console.log("   - 5 turnos hoy (atendido, confirmado, cancelado, 2 pendientes)");
  console.log("   - 19 turnos adicionales (semana actual, próximas 2 semanas, semana pasada)");
  console.log("   - 3 ausencias históricas de Juan (activa alerta)");
  console.log("   - 2 pagos hoy ($23.500 total)");
  console.log("   - Hueco de 11:00 a 15:00 (turno de Laura a las 12 está cancelado, no cuenta)");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1); });
