import { Resend } from "resend";
import {
  ASESORIA_CONTACT_EMAIL,
  buildAsesoriaEmails,
  type AsesoriaEmailInput,
} from "@/lib/email/asesoria-email-templates";
import { getResendApiKey } from "@/lib/email/resend-config";

const DEFAULT_FROM = `Cotizador Premium <${ASESORIA_CONTACT_EMAIL}>`;

export async function sendAsesoriaEmails(input: AsesoriaEmailInput) {
  const apiKey = process.env.RESEND_ASESORIA_API_KEY?.trim() || getResendApiKey();
  const resend = new Resend(apiKey);
  const from = process.env.RESEND_ASESORIA_FROM_EMAIL?.trim() || DEFAULT_FROM;
  const { client, team } = buildAsesoriaEmails(input);

  const { data, error } = await resend.batch.send([
    {
      from,
      to: ASESORIA_CONTACT_EMAIL,
      replyTo: input.email,
      ...team,
    },
    {
      from,
      to: input.email,
      replyTo: ASESORIA_CONTACT_EMAIL,
      ...client,
    },
  ], { idempotencyKey: `asesoria/${input.submissionId}` });

  if (error || data?.data.length !== 2) {
    console.error("[solicitud-asesoria] Resend", error?.name, error?.statusCode);
    throw new Error("Resend no confirmó los dos correos");
  }
}
