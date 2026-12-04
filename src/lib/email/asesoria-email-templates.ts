import { escapeHtml } from "@/lib/email/escape-html";
import { COTIZADOR_PREMIUM_PALETTE as palette } from "@/lib/partner-entity/cotizador-premium-palette";

export const ASESORIA_CONTACT_EMAIL = "contacto@cotizadorpremium.cl";
const BRAND_ICON_URL = "https://cotizadorpremium.cl/apple-icon.png";

export interface AsesoriaEmailInput {
  submissionId: string;
  fullName: string;
  email: string;
  phone: string;
  preferredContact: string;
  details: ReadonlyArray<readonly [label: string, value: string | undefined]>;
}

interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

const contactOptions = {
  whatsapp: {
    label: "WhatsApp",
    title: "Contacto por WhatsApp",
    description: "Un asesor te escribirá por WhatsApp.",
  },
  telefono: {
    label: "Teléfono",
    title: "Contacto por teléfono",
    description: "Un asesor te llamará al número que ingresaste.",
  },
  email: {
    label: "Correo electrónico",
    title: "Contacto por correo",
    description: "Un asesor te escribirá al correo que ingresaste.",
  },
  "video-llamada": {
    label: "Videollamada",
    title: "Coordinación de la videollamada",
    description: "Un asesor se comunicará contigo para acordar un horario.",
  },
};

function getContactOption(preference: string) {
  if (Object.hasOwn(contactOptions, preference)) {
    return contactOptions[preference as keyof typeof contactOptions];
  }
  return {
    label: "Medio seleccionado",
    title: "Contacto con un asesor",
    description: "Un asesor te contactará por el medio que elegiste.",
  };
}

function getContactAction(input: AsesoriaEmailInput) {
  const digits = input.phone.replace(/\D/g, "");
  const international = input.phone.trim().startsWith("+") && /^[1-9]\d{7,14}$/.test(digits);
  const chilean = /^56[2-9]\d{8}$/.test(digits);
  const local = /^[2-9]\d{8}$/.test(digits);
  const phone = international || chilean ? digits : local ? `56${digits}` : "";

  if (phone && input.preferredContact === "whatsapp") {
    return { label: "Contactar por WhatsApp", href: `https://wa.me/${phone}` };
  }
  if (phone && input.preferredContact === "telefono") {
    return { label: "Llamar al cliente", href: `tel:+${phone}` };
  }
  return {
    label: "Responder al cliente",
    href: `mailto:${encodeURIComponent(input.email).replace("%40", "@")}`,
  };
}

function renderShell(subject: string, title: string, body: string) {
  return `<!doctype html>
<html lang="es-CL" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${escapeHtml(subject)}</title>
  <style>
    @media screen and (max-width: 480px) {
      .cp-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .cp-title { font-size: 29px !important; line-height: 35px !important; }
      .cp-details { table-layout: auto !important; }
      .cp-detail-row { display: block !important; width: 100% !important; }
      .cp-detail { display: block !important; box-sizing: border-box; width: 100% !important; padding-right: 0 !important; }
      .cp-detail-empty { display: none !important; }
    }
    @media (prefers-color-scheme: dark) {
      .cp-page { background-color: #111b2b !important; }
      .cp-card { background-color: #172842 !important; }
      .cp-ink { color: #f2f6fd !important; }
      .cp-muted { color: #becde2 !important; }
      .cp-panel { background-color: #223954 !important; }
    }
  </style>
</head>
<body class="cp-page" style="margin:0;padding:0;background-color:${palette.bgLayout};font-family:Arial,Helvetica,sans-serif;">
  <table lang="es-CL" dir="ltr" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr><td align="center" style="padding:16px 10px;">
      <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
      <table class="cp-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:12px;">
        <tr><td class="cp-pad" bgcolor="${palette.primaryDark}" style="padding:21px 28px 24px;background-color:${palette.primaryDark};border-radius:12px 12px 0 0;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;background-color:#ffffff;border-radius:8px;">
                <img src="${BRAND_ICON_URL}" width="28" height="28" alt="" role="presentation" style="display:block;width:28px;height:28px;border:0;">
              </td>
              <td style="padding-left:10px;color:#ffffff;font-size:15px;line-height:21px;font-weight:bold;">Cotizador Premium</td>
            </tr>
          </table>
          <h1 class="cp-title" style="margin:19px 0 11px;color:#ffffff;font-size:34px;line-height:41px;font-weight:bold;overflow-wrap:anywhere;">${escapeHtml(title)}</h1>
          <table role="presentation" width="34" cellspacing="0" cellpadding="0" border="0">
            <tr><td height="4" bgcolor="${palette.secondary}" style="height:4px;line-height:4px;font-size:1px;border-radius:2px;">&nbsp;</td></tr>
          </table>
        </td></tr>
        <tr><td class="cp-pad cp-ink" style="padding:24px 28px 27px;color:${palette.primaryDark};font-size:16px;line-height:24px;">
          ${body}
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

function renderReference(reference: string) {
  return `<p class="cp-panel cp-ink" style="margin:21px 0 0;padding:12px 14px;background-color:#edf4fa;border-radius:8px;color:${palette.primaryDark};font-size:14px;line-height:21px;">
    Referencia de la solicitud&nbsp; <strong>${escapeHtml(reference)}</strong>
  </p>`;
}

function renderClient(input: AsesoriaEmailInput, reference: string): EmailContent {
  const firstName = input.fullName.split(" ")[0];
  const contact = getContactOption(input.preferredContact);
  const subject = `${firstName}, ya recibimos tu solicitud · ${reference}`;
  const steps = [
    ["Solicitud recibida", "Ya tenemos tu solicitud de asesoría."],
    [contact.title, contact.description],
    ["Revisión de opciones", "Podrás comparar planes de Isapre y resolver tus dudas."],
  ];
  const timeline = steps.map(([title, description], index) => `
    <tr>
      <td width="40" valign="top" style="width:40px;padding-bottom:16px;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
          <tr><td width="27" height="27" align="center" valign="middle" style="width:27px;height:27px;background-color:${index === 0 ? palette.secondaryMuted : "#edf4fa"};border-radius:14px;color:${palette.criteriaRing};font-size:13px;line-height:19px;font-weight:bold;">
            ${index === 0 ? "&#10003;" : index + 1}
          </td></tr>
        </table>
      </td>
      <td valign="top" style="padding:0 0 16px;">
        <h3 class="cp-ink" style="margin:0 0 3px;color:${palette.primaryDark};font-size:16px;line-height:22px;">${escapeHtml(title)}</h3>
        <p class="cp-muted" style="margin:0;color:#435d7c;font-size:15px;line-height:22px;">${escapeHtml(description)}</p>
      </td>
    </tr>`).join("");
  const help = "Si necesitas actualizar algún dato, responde a este correo.";
  const body = `
    <h2 class="cp-ink" style="margin:0 0 17px;color:${palette.primaryDark};font-size:22px;line-height:28px;">Así sigue tu asesoría</h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${timeline}</table>
    ${renderReference(reference)}
    <p class="cp-muted" style="margin:17px 0 0;color:#435d7c;font-size:14px;line-height:21px;">${help}</p>`;

  return {
    subject,
    html: renderShell(subject, `¡Gracias, ${firstName}!`, body),
    text: [
      `¡Gracias, ${firstName}!`,
      "Así sigue tu asesoría",
      ...steps.map(([title, detail], index) => `${index + 1}. ${title}\n${detail}`),
      `Referencia ${reference}`,
      help,
    ].join("\n\n"),
  };
}

function renderTeam(input: AsesoriaEmailInput, reference: string): EmailContent {
  const contact = getContactOption(input.preferredContact);
  const action = getContactAction(input);
  const subject = `Por contactar · ${input.fullName} · ${reference}`;
  const details = [["Correo", input.email] as const, ...input.details]
    .filter((row): row is readonly [string, string] => Boolean(row[1]));
  const fields = details.map(([label, value]) => `
    <td class="cp-detail" width="50%" valign="top" style="width:50%;padding:0 12px 14px 0;overflow-wrap:anywhere;word-break:break-word;">
      <strong class="cp-muted" style="color:#435d7c;font-size:13px;line-height:19px;">${escapeHtml(label)}</strong><br>
      <span class="cp-ink" style="color:${palette.primaryDark};font-size:15px;line-height:21px;">${escapeHtml(value)}</span>
    </td>`);
  const detailRows: string[] = [];
  for (let index = 0; index < fields.length; index += 2) {
    const trailing = fields[index + 1] ?? '<td class="cp-detail-empty" width="50%"></td>';
    detailRows.push(`<tr class="cp-detail-row">${fields[index]}${trailing}</tr>`);
  }
  const body = `
    <h2 class="cp-ink" style="margin:0 0 4px;color:${palette.primaryDark};font-size:25px;line-height:31px;overflow-wrap:anywhere;">${escapeHtml(input.fullName)}</h2>
    <p class="cp-muted" style="margin:0 0 15px;color:#435d7c;font-size:15px;line-height:23px;">${escapeHtml(contact.label)} &middot; ${escapeHtml(input.phone)}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
      <tr><td align="center" bgcolor="${palette.criteriaRing}" style="background-color:${palette.criteriaRing};border-radius:8px;mso-padding-alt:12px 16px;">
        <a href="${escapeHtml(action.href)}" style="display:inline-block;padding:12px 16px;border-radius:8px;color:#ffffff;font-size:15px;line-height:22px;font-weight:bold;text-decoration:none;">${action.label}</a>
      </td></tr>
    </table>
    <h2 class="cp-ink" style="margin:22px 0 14px;color:${palette.primaryDark};font-size:19px;line-height:26px;">Datos para preparar la asesoría</h2>
    <table class="cp-details" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">${detailRows.join("")}</table>
    ${renderReference(reference)}`;

  return {
    subject,
    html: renderShell(subject, "Contacto pendiente", body),
    text: [
      "Contacto pendiente",
      `${input.fullName}\n${contact.label} · ${input.phone}`,
      `${action.label}\n${action.href}`,
      "Datos para preparar la asesoría",
      details.map(([label, value]) => `${label} — ${value}`).join("\n"),
      `Referencia ${reference}`,
    ].join("\n\n"),
  };
}

export function buildAsesoriaEmails(input: AsesoriaEmailInput) {
  const normalized = { ...input, fullName: input.fullName.trim().replace(/\s+/g, " ") };
  const reference = input.submissionId.slice(0, 8).toUpperCase();
  return {
    client: renderClient(normalized, reference),
    team: renderTeam(normalized, reference),
  };
}
