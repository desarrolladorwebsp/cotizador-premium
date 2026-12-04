import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CARGAS_MEDICAS_OPTIONS,
  CONTACTO_OPTIONS,
  MOTIVO_OPTIONS,
  PREVISION_OPTIONS,
  REGIONES_CHILE,
} from "@/components/platform/landing/landing-asesoria-form-data";
import { sendAsesoriaEmails } from "@/lib/email/send-asesoria-emails";
import { enforcePublicPostGuard } from "@/lib/security/public-post-guard";
import { checkRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

const LEAD_SOURCE = "Formulario web - Cotizador Premium";
const DEFAULT_COTIZADOR_API_URL = "https://isaprespremium.cl";
const SEND_ERROR = "No pudimos enviar tu solicitud. Intenta nuevamente.";

const optionalText = z.string().trim().max(120).optional();
const leadSchema = z.object({
  nombreCompleto: z.string().trim().min(2).max(120),
  correo: z.string().trim().max(254).pipe(z.email())
    .transform((email) => email.toLowerCase()),
  celular: z.string().trim().max(25).refine(
    (phone) => /^[+\d .()-]+$/.test(phone) &&
      /^\d{8,15}$/.test(phone.replace(/\D/g, "")),
  ),
  rut: optionalText,
  edad: optionalText,
  previsionActual: z.string().trim().min(1).max(120),
  ufActual: optionalText,
  regionResidencia: z.string().trim().min(1).max(120),
  cargas: z.string().trim().min(1).max(120),
  edadCargas: optionalText,
  rentaImponible: z.string().trim().min(1).max(120),
  motivo: optionalText,
  preferenciaContacto: z.string().trim().min(1).max(30),
  autorizaDatos: z.literal(true),
});

const honeypotSchema = z.object({
  website: z.string().optional(),
  _hp: z.string().optional(),
});
const submissionSchema = z.uuid();

type Lead = z.infer<typeof leadSchema>;

function selectedLabel(
  options: readonly { label: string; value: string }[],
  value?: string,
) {
  return options.find((option) => option.value === value)?.label;
}

function mapPreferenciaContacto(value: string): string | undefined {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;
  if (normalized === "correo" || normalized === "email") return "email";
  if (normalized === "telefono" || normalized === "teléfono") return "telefono";
  if (
    normalized === "video_llamada" ||
    normalized === "video-llamada" ||
    normalized === "zoom"
  ) {
    return "video-llamada";
  }
  if (normalized === "whatsapp") return "whatsapp";
  return normalized;
}

function normalizeOptionalRut(value: string): string | null {
  const cleaned = value.replace(/[.\s]/g, "").toUpperCase();
  if (!cleaned) return null;
  const match = cleaned.match(/^(\d{7,8})-?([\dK])$/);
  if (!match) return null;

  const body = match[1];
  const dv = match[2];
  let sum = 0;
  let mul = 2;
  for (let i = body.length - 1; i >= 0; i -= 1) {
    sum += Number(body[i]) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const expected = 11 - (sum % 11);
  const expectedDv =
    expected === 11 ? "0" : expected === 10 ? "K" : String(expected);
  if (expectedDv !== dv) return null;

  return `${body}-${dv}`;
}

function getClientsEndpoint(): string {
  const base = (
    process.env.COTIZADOR_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_ENGINE_APP_URL?.trim() ||
    DEFAULT_COTIZADOR_API_URL
  ).replace(/\/$/, "");
  return `${base}/api/public/v1/clients`;
}

function getApiSecret(): string | undefined {
  return (
    process.env.COTIZADOR_PUBLIC_API_SECRET?.trim() ||
    process.env.PUBLIC_API_SECRET?.trim() ||
    undefined
  );
}

function compactMetadata(
  input: Record<string, string | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value && value.trim()) out[key] = value.trim();
  }
  return out;
}

async function registerLead(body: Lead): Promise<boolean> {
  const secret = getApiSecret();
  if (!secret) return false;

  const fullName = body.nombreCompleto;
  const email = body.correo;
  const phone = body.celular;
  const rut = normalizeOptionalRut(body.rut ?? "");
  const preferenciaContacto = mapPreferenciaContacto(body.preferenciaContacto);
  const motivo = body.motivo;

  const payload = {
    fullName,
    email,
    phone,
    ...(rut ? { rut } : {}),
    source: LEAD_SOURCE,
    ...(preferenciaContacto ? { preferenciaContacto } : {}),
    ...(motivo ? { notes: `Motivo: ${motivo}` } : {}),
    metadata: compactMetadata({
      sitio: "Cotizador Premium",
      edad: body.edad,
      "previsión actual": body.previsionActual,
      "UF actuales": body.ufActual,
      región: body.regionResidencia,
      "cargas médicas": body.cargas,
      "edad cargas": body.edadCargas,
      "renta imponible": body.rentaImponible,
    }),
    executiveKind: "ISAPRES_PREMIUM" as const,
    autoAssign: false,
    notifyAdmin: false,
  };

  try {
    const response = await fetch(getClientsEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });

    if (!response.ok) {
      console.error("[solicitud-asesoria] Registro CRM rechazado", response.status);
    }
    return response.ok;
  } catch {
    console.error("[solicitud-asesoria] Registro CRM no disponible");
    return false;
  }
}

export async function POST(request: Request) {
  const blocked = enforcePublicPostGuard(request, "asesoria");
  if (blocked) return blocked;

  const raw: unknown = await request.json().catch(() => null);
  const honeypot = honeypotSchema.safeParse(raw);
  if (honeypot.success && (honeypot.data.website?.trim() || honeypot.data._hp?.trim())) {
    return NextResponse.json({ ok: true, registered: false });
  }

  const parsed = leadSchema.safeParse(raw);
  const submission = submissionSchema.safeParse(request.headers.get("idempotency-key"));
  if (!parsed.success || !submission.success) {
    return NextResponse.json({
      ok: false,
      error: "Revisa los datos del formulario y vuelve a enviarlo.",
    }, { status: 400 });
  }

  const lead = parsed.data;
  const rate = checkRateLimit(`asesoria-email:${lead.correo}`, {
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json({
      ok: false,
      error: "Intenta nuevamente en unos minutos.",
    }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds ?? 60) } });
  }

  try {
    await sendAsesoriaEmails({
      submissionId: submission.data,
      fullName: lead.nombreCompleto,
      email: lead.correo,
      phone: lead.celular,
      details: [
        ["Preferencia de contacto", selectedLabel(CONTACTO_OPTIONS, lead.preferenciaContacto)],
        ["Región", selectedLabel(REGIONES_CHILE, lead.regionResidencia)],
        ["Edad", lead.edad],
        ["Previsión actual", selectedLabel(PREVISION_OPTIONS, lead.previsionActual)],
        ["Valor actual en UF", lead.ufActual],
        ["Cargas", selectedLabel(CARGAS_MEDICAS_OPTIONS, lead.cargas)],
        ["Edades de las cargas", lead.edadCargas],
        ["Renta imponible aproximada", lead.rentaImponible],
        ["Motivo", selectedLabel(MOTIVO_OPTIONS, lead.motivo)],
      ],
    });
  } catch {
    console.error("[solicitud-asesoria] El envío de ambos correos no se pudo confirmar");
    return NextResponse.json({ ok: false, error: SEND_ERROR }, { status: 502 });
  }

  const registered = await registerLead(lead);
  return NextResponse.json({ ok: true, registered });
}
