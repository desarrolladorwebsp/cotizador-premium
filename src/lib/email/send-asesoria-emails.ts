import { Resend } from "resend";
import { buildEmailShell, resolvePremiumEmailBrand } from "@/lib/email/email-branding";
import { escapeHtml } from "@/lib/email/escape-html";
import { getResendApiKey } from "@/lib/email/resend-config";

const CONTACT_EMAIL = "contacto@cotizadorpremium.cl";
const DEFAULT_FROM = `Cotizador Premium <${CONTACT_EMAIL}>`;

interface AsesoriaEmailInput {
  submissionId: string;
  fullName: string;
  email: string;
  phone: string;
  details: ReadonlyArray<readonly [label: string, value: string | undefined]>;
}

export async function sendAsesoriaEmails(input: AsesoriaEmailInput) {
  const apiKey = process.env.RESEND_ASESORIA_API_KEY?.trim() || getResendApiKey();
  const resend = new Resend(apiKey);
  const from = process.env.RESEND_ASESORIA_FROM_EMAIL?.trim() || DEFAULT_FROM;
  const brand = { ...resolvePremiumEmailBrand(), logoContentId: undefined };
  const reference = input.submissionId.slice(0, 8).toUpperCase();
  const teamSubject = `Nueva solicitud de asesoría de Cotizador Premium · ${reference}`;
  const clientSubject = `Recibimos tu solicitud de asesoría · ${reference}`;
  const rows: AsesoriaEmailInput["details"] = [
    ["Nombre", input.fullName],
    ["Correo", input.email],
    ["Teléfono", input.phone],
    ...input.details,
  ];
  const teamText = [
    "Se recibió una solicitud de asesoría desde cotizadorpremium.cl.",
    ...rows.flatMap(([label, value]) => value ? [`${label}: ${value}`] : []),
    `Referencia: ${reference}`,
  ].join("\n");
  const teamBody = `<p>Se recibió una solicitud de asesoría desde cotizadorpremium.cl.</p>
    <dl>${rows.flatMap(([label, value]) => value
      ? [`<dt><strong>${escapeHtml(label)}</strong></dt><dd>${escapeHtml(value)}</dd>`]
      : []).join("")}</dl>
    <p>Referencia: ${reference}</p>`;
  const clientText = [
    "Recibimos tu solicitud de asesoría en Cotizador Premium.",
    "Un asesor te contactará por el medio que seleccionaste para ayudarte a comparar planes.",
    `Referencia: ${reference}`,
    `Si necesitas actualizar algún dato, responde a este correo o escríbenos a ${CONTACT_EMAIL}.`,
  ].join("\n\n");
  const clientBody = `<p>Recibimos tu solicitud de asesoría en Cotizador Premium.</p>
    <p>Un asesor te contactará por el medio que seleccionaste para ayudarte a comparar planes.</p>
    <p>Referencia: ${reference}</p>
    <p>Si necesitas actualizar algún dato, responde a este correo.</p>`;

  const { data, error } = await resend.batch.send([
    {
      from,
      to: CONTACT_EMAIL,
      replyTo: input.email,
      subject: teamSubject,
      html: buildEmailShell(brand, "Nueva solicitud de asesoría", teamBody, "Cotizador Premium"),
      text: teamText,
    },
    {
      from,
      to: input.email,
      replyTo: CONTACT_EMAIL,
      subject: clientSubject,
      html: buildEmailShell(brand, "Recibimos tu solicitud", clientBody, "Cotizador Premium"),
      text: clientText,
    },
  ], { idempotencyKey: `asesoria/${input.submissionId}` });

  if (error || data?.data.length !== 2) {
    console.error("[solicitud-asesoria] Resend", error?.name, error?.statusCode);
    throw new Error("Resend no confirmó los dos correos");
  }
}
