/**
 * Outbound email via Resend's REST API (no SDK dependency).
 * Emails are silently skipped when RESEND_API_KEY is not configured, so the
 * rest of the product works without an email provider.
 */

export function emailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

function fromAddress(): string {
  return process.env.EMAIL_FROM || "PropFight <alerts@propfight.app>";
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
    }),
  });
  return res.ok;
}

const appUrl = () =>
  (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

export function emailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f9f9f7;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#101f33;">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
    <p style="font-size:20px;font-weight:800;margin:0 0 24px;">Prop<span style="color:#1c5cab;">Fight</span></p>
    <div style="background:#fcfcfb;border:1px solid #e1e0d9;border-radius:12px;padding:28px;">
      <h1 style="font-size:20px;margin:0 0 16px;">${title}</h1>
      ${bodyHtml}
    </div>
    <p style="font-size:11px;color:#898781;margin-top:20px;line-height:1.5;">
      You're receiving this because you track properties on PropFight.
      Manage tracked properties from your
      <a href="${appUrl()}/dashboard" style="color:#1c5cab;">dashboard</a>.
      PropFight is informational only — not legal or tax advice.
    </p>
  </div>
</body>
</html>`;
}

export function deadlineEmail(
  name: string | null,
  year: number,
  properties: {
    address: string;
    propertyId: string;
    variancePct: number | null;
  }[]
): { subject: string; html: string } {
  const rows = properties
    .map(
      (p) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #eceae4;">
          <a href="${appUrl()}/property/${p.propertyId}" style="color:#1c5cab;font-weight:600;">${p.address}</a>
        </td>
        <td style="padding:8px 0;border-bottom:1px solid #eceae4;text-align:right;font-weight:700;color:${(p.variancePct ?? 0) > 2 ? "#d03b3b" : "#101f33"};">
          ${p.variancePct != null ? `${p.variancePct > 0 ? "+" : ""}${p.variancePct.toFixed(1)}%` : "--"}
        </td>
      </tr>`
    )
    .join("");

  return {
    subject: `Protest deadline is coming — ${properties.length} of your tracked ${properties.length === 1 ? "home looks" : "homes look"} over-taxed`,
    html: emailLayout(
      `The ${year} protest window is open`,
      `<p style="line-height:1.6;margin:0 0 16px;">${name ? `${name}, the` : "The"} Texas protest deadline is
       <strong>May 15</strong> (or 30 days after your appraisal notice). These tracked properties are
       currently taxed above their market estimate:</p>
       <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">${rows}</table>
       <a href="${appUrl()}/dashboard"
          style="display:inline-block;background:#1c5cab;color:#ffffff;font-weight:700;font-size:14px;
                 padding:12px 22px;border-radius:8px;text-decoration:none;">
         Build my protest packet
       </a>`
    ),
  };
}

export function newValueEmail(
  name: string | null,
  property: {
    address: string;
    propertyId: string;
    year: number;
    taxable: number;
    previousTaxable: number | null;
    variancePct: number | null;
  }
): { subject: string; html: string } {
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);
  const changeLine =
    property.previousTaxable && property.previousTaxable > 0
      ? `<p style="line-height:1.6;margin:0 0 16px;">That's a
         <strong>${(((property.taxable - property.previousTaxable) / property.previousTaxable) * 100).toFixed(1)}%</strong>
         change from last year's ${fmt(property.previousTaxable)}.</p>`
      : "";

  return {
    subject: `New ${property.year} value for ${property.address}: ${fmt(property.taxable)}`,
    html: emailLayout(
      `The county posted a new value`,
      `<p style="line-height:1.6;margin:0 0 16px;">${name ? `${name}, the` : "The"} appraisal district's
       ${property.year} taxable value for <strong>${property.address}</strong> is now
       <strong>${fmt(property.taxable)}</strong>${
         property.variancePct != null
           ? ` — <strong style="color:${property.variancePct > 2 ? "#d03b3b" : "#006300"};">${property.variancePct > 0 ? "+" : ""}${property.variancePct.toFixed(1)}%</strong> vs. its market estimate`
           : ""
       }.</p>
       ${changeLine}
       <a href="${appUrl()}/property/${property.propertyId}"
          style="display:inline-block;background:#1c5cab;color:#ffffff;font-weight:700;font-size:14px;
                 padding:12px 22px;border-radius:8px;text-decoration:none;">
         See the full report
       </a>`
    ),
  };
}
