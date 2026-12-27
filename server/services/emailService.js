import nodemailer from 'nodemailer';

function isPlaceholder(val) {
  const lower = String(val || '').trim().toLowerCase();
  if (!lower) return true;
  return (
    lower.includes('your-email') ||
    lower.includes('your_email') ||
    lower.includes('your_gmail') ||
    lower.includes('your-gmail') ||
    lower.includes('16_char_app_password') ||
    lower.includes('16-char-app-password') ||
    lower.includes('paste_your') ||
    lower.endsWith('@example.com')
  );
}

function isSmtpConfigured() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  return Boolean(host && !isPlaceholder(user) && !isPlaceholder(pass));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let cachedTransporter = null;

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  const port = Number(process.env.SMTP_PORT) || 587;
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return cachedTransporter;
}

export async function sendReminderEmail({ to, userName, item, milestoneType, daysLeft, targetDate }) {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, skipped: true, reason: 'SMTP credentials not configured.' };
  }

  const clientUrl =
    process.env.CLIENT_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173');
  const isWarranty = item.category === 'electronics';
  const metricLabel = isWarranty ? 'Warranty' : 'Product Expiry';

  let badgeColor = '#d97706';
  let badgeBg = '#fef3c7';
  let statusHeading = `Expiring in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;

  if (milestoneType === 'expired') {
    badgeColor = '#e11d48';
    badgeBg = '#ffe4e6';
    statusHeading =
      daysLeft === 0
        ? `${metricLabel} Ends Today`
        : `${metricLabel} Expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago`;
  } else if (milestoneType === '7_day_warning') {
    badgeColor = '#ea580c';
    badgeBg = '#ffedd5';
    statusHeading = `Urgent: ${metricLabel} ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
  } else if (milestoneType === '14_day_warning') {
    badgeColor = '#0284c7';
    badgeBg = '#e0f2fe';
    statusHeading = `Heads Up: ${metricLabel} ends in ${daysLeft} days`;
  }

  const subject = `[ExpireX] ${statusHeading} — ${item.name}`;

  const html = `
  <!DOCTYPE html>
  <html>
    <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
      <div style="max-width:560px;margin:32px auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
        <div style="background:#0f172a;padding:24px 28px;">
          <div style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">ExpireX</div>
          <div style="font-size:13px;color:#94a3b8;margin-top:4px;">Smart Expiry & Warranty Reminder</div>
        </div>
        <div style="padding:28px;">
          <p style="margin:0 0 16px;font-size:15px;color:#334155;">Hi ${escapeHtml(userName || 'there')},</p>
          <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:${badgeBg};color:${badgeColor};font-size:12px;font-weight:600;margin-bottom:14px;">
            ${escapeHtml(statusHeading)}
          </div>
          <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">${escapeHtml(item.name)}</h2>
          <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:12px;margin:16px 0 24px;">
            <tr>
              <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Category</td>
              <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#0f172a;text-transform:capitalize;border-bottom:1px solid #e2e8f0;">${escapeHtml(item.category)}</td>
            </tr>
            ${
              item.brand_or_manufacturer
                ? `<tr>
                    <td style="padding:10px 14px;font-size:13px;color:#64748b;border-bottom:1px solid #e2e8f0;">Brand / Manufacturer</td>
                    <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#0f172a;border-bottom:1px solid #e2e8f0;">${escapeHtml(item.brand_or_manufacturer)}</td>
                  </tr>`
                : ''
            }
            <tr>
              <td style="padding:10px 14px;font-size:13px;color:#64748b;">Target Date</td>
              <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#0f172a;">${targetDate}</td>
            </tr>
          </table>
          <a href="${clientUrl}/items/${item.id}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:10px;">
            View Item Details
          </a>
        </div>
        <div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
          You received this alert because email notifications are enabled in your ExpireX settings.
        </div>
      </div>
    </body>
  </html>`;

  try {
    await transporter.sendMail({
      from: `"ExpireX Alerts" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    return { sent: true, skipped: false };
  } catch (err) {
    console.error('[EmailService] Failed to send email:', err.message);
    return { sent: false, skipped: false, reason: err.message };
  }
}
