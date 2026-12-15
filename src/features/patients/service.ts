import "server-only";
import type { Actor } from "@/lib/access";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { patientQuery, type PatientProfile, type PatientList } from "./model";

export const patientWriters = ["ADMIN", "RECEPTION"] as const;
function patientScope(actor: Actor): Prisma.PatientWhereInput {
  return actor.role === "DOCTOR"
    ? {
        AND: [
          {
            OR: [
              {
                appointments: {
                  some: {
                    doctorId: actor.doctorId!,
                    status: { not: "CANCELLED" },
                  },
                },
              },
              {
                admissions: {
                  some: {
                    doctorId: actor.doctorId!,
                    status: { not: "DISCHARGED" },
                  },
                },
              },
            ],
          },
        ],
      }
    : {};
}

const rowFields = {
  id: true,
  uhid: true,
  fullName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  createdAt: true,
} as const;
export const profileFields = {
  ...rowFields,
  address: true,
  emergencyName: true,
  emergencyPhone: true,
  updatedAt: true,
} as const;

export function profileData(
  patient: Prisma.PatientGetPayload<{ select: typeof profileFields }>,
): PatientProfile {
  return {
    ...patient,
    dateOfBirth: patient.dateOfBirth.toISOString().slice(0, 10),
    createdAt: patient.createdAt.toISOString(),
    updatedAt: patient.updatedAt.toISOString(),
  };
}
export async function findPatient(actor: Actor, id: string) {
  const patient = await db.patient.findFirst({
    where: { AND: [patientScope(actor), { id }] },
    select: profileFields,
  });
  return patient ? profileData(patient) : null;
}

export async function listPatients(
  actor: Actor,
  params: URLSearchParams,
): Promise<PatientList> {
  const { q, page, pageSize, gender } = patientQuery.parse(
    Object.fromEntries(params),
  );
  // Treat SQL wildcard characters in a search as literal input.
  const literal = q.replace(/[\\%_]/g, "\\$&");
  const digits = q.replace(/[\s()+-]/g, "");
  const where: Prisma.PatientWhereInput = {
    ...patientScope(actor),
    gender,
    ...(q && {
      OR: [
        { fullName: { contains: literal, mode: "insensitive" } },
        { uhid: { contains: literal, mode: "insensitive" } },
        ...(/^\d+$/.test(digits) ? [{ phone: { contains: digits } }] : []),
      ],
    }),
  };
  const [total, patients] = await db.$transaction(
    [
      db.patient.count({ where }),
      db.patient.findMany({
        where,
        select: rowFields,
        take: pageSize,
        skip: (page - 1) * pageSize,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return {
    data: patients.map((patient) => ({
      ...patient,
      dateOfBirth: patient.dateOfBirth.toISOString().slice(0, 10),
      createdAt: patient.createdAt.toISOString(),
    })),
    meta: { page, pageSize, total },
  };
}
