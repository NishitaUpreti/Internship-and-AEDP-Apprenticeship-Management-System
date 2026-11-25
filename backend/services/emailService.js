const nodemailer = require("nodemailer");

// In-memory test store for automated testing and auditing
const sentEmailHistory = [];

let cachedTransporter = null;

/**
 * Parses and returns SMTP configuration from environment variables
 */
function getEmailDeliveryConfig() {
    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = parseInt(process.env.SMTP_PORT || "587", 10);
    const user = process.env.SMTP_USER ? process.env.SMTP_USER.trim() : "";
    const pass = process.env.SMTP_PASS ? process.env.SMTP_PASS.trim() : "";
    const secure = process.env.SMTP_SECURE === "true" || port === 465;
    const isConfigured = !!(user && pass && user !== "your_sender_account@gmail.com" && pass !== "your_16_char_google_app_password");

    const defaultFrom = user ? `WorkLedger Verification <${user}>` : "WorkLedger Verification <noreply@workledger.io>";
    const from = process.env.EMAIL_FROM || defaultFrom;

    return {
        isConfigured,
        host,
        port,
        secure,
        user,
        pass,
        from
    };
}

/**
 * Creates or retrieves reusable SMTP transporter
 */
function getOrCreateSmtpTransporter() {
    const config = getEmailDeliveryConfig();

    if (!config.isConfigured) {
        return null;
    }

    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            auth: {
                user: config.user,
                pass: config.pass
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000
        });
    }

    return cachedTransporter;
}

/**
 * Resets cached transporter (useful after environment updates)
 */
function resetTransporterCache() {
    cachedTransporter = null;
}

/**
 * Verifies SMTP connectivity and authentication with the mail server
 * @returns {Promise<{ isConnected: boolean, status: string, error?: string, host?: string, user?: string }>}
 */
async function verifySmtpConnection() {
    const config = getEmailDeliveryConfig();

    if (!config.isConfigured) {
        return {
            isConnected: false,
            status: "SMTP_CONFIGURATION_MISSING",
            error: "SMTP credentials are not configured in backend/.env (SMTP_USER and SMTP_PASS are required)."
        };
    }

    try {
        const transporter = getOrCreateSmtpTransporter();
        await transporter.verify();
        return {
            isConnected: true,
            status: "REAL_SMTP_AUTHENTICATED",
            host: config.host,
            port: config.port,
            user: config.user
        };
    } catch (err) {
        console.error("[SMTP VERIFY ERROR]:", err.message);
        const isAuthError = err.code === "EAUTH" || (err.message && (err.message.includes("Invalid login") || err.message.includes("Username and Password not accepted")));
        const isConnError = ["ESOCKET", "ECONNECTION", "ETIMEDOUT", "ENOTFOUND"].includes(err.code);

        return {
            isConnected: false,
            status: isAuthError ? "SMTP_AUTHENTICATION_FAILED" : (isConnError ? "SMTP_CONNECTION_FAILED" : "SMTP_FAILURE"),
            error: isAuthError
                ? "SMTP authentication failed: Invalid login credentials or Google App Password."
                : `SMTP connection failed: ${err.message}`
        };
    }
}

/**
 * Generates WorkLedger branded HTML verification email
 */
function generateOtpHtmlTemplate({ otp, to, studentName }) {
    const greetingName = studentName ? ` ${studentName}` : "";
    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WorkLedger Verification Code</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #101D2C;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #FFFFFF;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #101D2C;
      padding: 40px 0;
    }
    .container {
      max-width: 520px;
      margin: 0 auto;
      background-color: #18232F;
      border: 1px solid #293746;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
    }
    .header {
      background-color: #141c25;
      padding: 28px 32px;
      border-bottom: 1px solid #293746;
      text-align: center;
    }
    .logo-text {
      font-size: 24px;
      font-weight: 800;
      color: #FFFFFF;
      letter-spacing: -0.5px;
    }
    .logo-accent {
      color: #55D6D0;
    }
    .slogan {
      display: block;
      font-size: 11px;
      font-weight: 700;
      color: #16A99C;
      text-transform: uppercase;
      letter-spacing: 2px;
      margin-top: 4px;
    }
    .content {
      padding: 32px;
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      background-color: rgba(22, 169, 156, 0.15);
      border: 1px solid #16A99C;
      color: #55D6D0;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      border-radius: 20px;
      margin-bottom: 16px;
    }
    h2 {
      font-size: 20px;
      font-weight: 700;
      color: #FFFFFF;
      margin: 0 0 12px 0;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #A8BBCB;
      margin: 0 0 20px 0;
    }
    .otp-box {
      background-color: #101D2C;
      border: 1px solid #FF7900;
      border-radius: 12px;
      padding: 20px;
      text-align: center;
      margin: 24px 0;
    }
    .otp-code {
      font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
      font-size: 38px;
      font-weight: 800;
      letter-spacing: 8px;
      color: #FF7900;
      margin: 0;
    }
    .expiry {
      font-size: 12px;
      color: #FF8F33;
      margin-top: 8px;
      font-weight: 600;
    }
    .notice {
      background-color: rgba(255, 121, 0, 0.08);
      border-left: 3px solid #FF7900;
      padding: 12px 16px;
      border-radius: 0 8px 8px 0;
      font-size: 12px;
      color: #A8BBCB;
      margin: 20px 0;
    }
    .footer {
      background-color: #141c25;
      padding: 20px 32px;
      border-top: 1px solid #293746;
      text-align: center;
      font-size: 11px;
      color: #6C7D93;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="logo-text">Work<span class="logo-accent">Ledger</span></div>
        <span class="slogan">Verified Work. Earned Credit.</span>
      </div>
      <div class="content">
        <div class="badge">Student Registration Verification</div>
        <h2>Verify Your University Email</h2>
        <p>Hello${greetingName},</p>
        <p>A verification OTP was requested for your WorkLedger student registration. Enter the 6-digit code below to unlock your verified academic profile:</p>

        <div class="otp-box">
          <div class="otp-code">${otp}</div>
          <div class="expiry">Expires in 5 minutes</div>
        </div>

        <div class="notice">
          <strong>Security Note:</strong> Never share this verification code with anyone. WorkLedger administrators will never ask for your code.
        </div>

        <p style="font-size: 12px; color: #6C7D93;">
          If you did not request this verification code, please ignore this email. An account cannot be registered without this one-time code.
        </p>
      </div>
      <div class="footer">
        WorkLedger &bull; National Education Policy (NEP 2020) Workplace Apprenticeship System<br>
        This automated notification was sent to ${to}.
      </div>
    </div>
  </div>
</body>
</html>
    `.trim();
}

/**
 * Builds email options for dispatch
 */
function buildMailOptions({ to, otp, studentName, from }) {
    const htmlContent = generateOtpHtmlTemplate({ otp, to, studentName });
    const textContent = `
WorkLedger — Verified Work. Earned Credit.
STUDENT REGISTRATION VERIFICATION

Hello${studentName ? ` ${studentName}` : ""},

A verification OTP was requested for your WorkLedger student registration.
Your one-time verification code is: ${otp}

This code expires in 5 minutes.
If you did not request this verification, please ignore this email.

WorkLedger Student Verification Team
Sent to: ${to}
    `.trim();

    return {
        from,
        to: to.toLowerCase().trim(),
        subject: `WorkLedger Student Verification OTP: ${otp}`,
        text: textContent,
        html: htmlContent
    };
}

/**
 * Sends a one-time verification code to a student's email address
 * Strictly differentiates real SMTP delivery from simulation and missing configuration
 *
 * @param {Object} params
 * @param {string} params.to - Recipient email address
 * @param {string} params.otp - 6-digit numeric OTP
 * @param {string} [params.studentName] - Optional student name for personalized greeting
 * @returns {Promise<Object>}
 */
async function sendOtpEmail({ to, otp, studentName }) {
    if (!to || !otp) {
        throw new Error("Recipient email and OTP are required to dispatch verification email.");
    }

    const config = getEmailDeliveryConfig();

    // Case 1: Real SMTP configured
    if (config.isConfigured) {
        try {
            const transporter = getOrCreateSmtpTransporter();
            const mailOptions = buildMailOptions({ to, otp, studentName, from: config.from });

            const info = await transporter.sendMail(mailOptions);

            sentEmailHistory.push({
                to: to.toLowerCase().trim(),
                otp,
                sentAt: new Date(),
                messageId: info.messageId,
                status: "REAL_SMTP_EMAIL_SENT"
            });

            return {
                success: true,
                status: "REAL_SMTP_EMAIL_SENT",
                messageId: info.messageId,
                recipient: to,
                accepted: info.accepted,
                response: info.response,
                isRealEmail: true
            };
        } catch (err) {
            console.error("[SMTP ERROR] Failed to deliver real email:", err.message);

            const isAuthError = err.code === "EAUTH" || (err.message && (err.message.includes("Invalid login") || err.message.includes("Username and Password not accepted")));
            const isConnError = ["ESOCKET", "ECONNECTION", "ETIMEDOUT", "ENOTFOUND"].includes(err.code);

            let status = "SMTP_CONNECTION_FAILED";
            if (isAuthError) status = "SMTP_AUTHENTICATION_FAILED";

            return {
                success: false,
                status,
                message: isAuthError
                    ? "SMTP authentication failed. Please verify your Google App Password in backend/.env."
                    : "We could not send your verification email. Please try again later.",
                error: err.message,
                recipient: to,
                isRealEmail: false
            };
        }
    }

    // Case 2: SMTP credentials missing, but development simulation explicitly enabled (e.g. for offline test suite)
    if (process.env.ALLOW_DEV_EMAIL_SIMULATION === "true") {
        const fallbackTransporter = nodemailer.createTransport({ jsonTransport: true });
        const mailOptions = buildMailOptions({ to, otp, studentName, from: config.from });
        const info = await fallbackTransporter.sendMail(mailOptions);

        sentEmailHistory.push({
            to: to.toLowerCase().trim(),
            otp,
            sentAt: new Date(),
            messageId: info.messageId,
            status: "DEVELOPMENT_SIMULATION_ONLY"
        });

        return {
            success: true,
            status: "DEVELOPMENT_SIMULATION_ONLY",
            messageId: info.messageId,
            recipient: to,
            isRealEmail: false,
            message: "Development simulation only: email was not delivered to real inbox."
        };
    }

    // Case 3: SMTP credentials missing and real delivery expected
    return {
        success: false,
        status: "SMTP_CONFIGURATION_MISSING",
        message: "Email service is not configured. Please contact the administrator.",
        recipient: to,
        isRealEmail: false
    };
}

/**
 * Sends an Account Activation & Invitation Email to an approved Employer or Staff applicant
 *
 * @param {object} params
 * @param {string} params.to - Recipient email address
 * @param {string} params.recipientName - Name of the approved applicant
 * @param {string} params.role - Approved role (e.g. EMPLOYER_ADMIN, FACULTY_SUPERVISOR)
 * @param {string} params.invitationUrl - Full activation URL with secure token
 * @param {string} [params.companyName] - Company name (if employer)
 * @returns {Promise<{ success: boolean, status: string, messageId?: string, isRealEmail: boolean }>}
 */
async function sendInvitationEmail({ to, recipientName, role, invitationUrl, companyName }) {
    const config = getEmailDeliveryConfig();
    const roleLabels = {
        EMPLOYER_ADMIN: "Employer Administrator",
        INDUSTRY_SUPERVISOR: "Industry Supervisor",
        FACULTY_SUPERVISOR: "Faculty Supervisor",
        INTERNSHIP_COORDINATOR: "Internship Coordinator"
    };
    const roleDisplay = roleLabels[role] || role;

    const subject = `WorkLedger Account Invitation — Access Approved (${roleDisplay})`;

    const textContent = `
Hello ${recipientName || "Applicant"},

Your access request for WorkLedger has been reviewed and APPROVED by institutional administration!

Role: ${roleDisplay}
${companyName ? `Organization: ${companyName}\n` : ""}Email: ${to}

To activate your account and establish your secure password, please click the link below (valid for 48 hours):
${invitationUrl}

If you did not request this account, please disregard this email.

Best regards,
WorkLedger Institutional Administration
Verified Work. Earned Credit.
`.trim();

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b131e; color: #e2e8f0; margin: 0; padding: 20px; }
    .container { max-width: 580px; margin: 0 auto; background-color: #101d2c; border: 1px solid #1e293b; border-radius: 12px; overflow: hidden; }
    .header { background: linear-gradient(135deg, #101d2c 0%, #1e293b 100%); padding: 28px 24px; text-align: center; border-bottom: 1px solid #1e293b; }
    .title { color: #ffffff; font-size: 22px; font-weight: 800; margin: 0; }
    .title span { color: #55D6D0; }
    .subtitle { color: #16A99C; font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; margin-top: 6px; }
    .body { padding: 32px 24px; }
    .badge { display: inline-block; padding: 6px 14px; background: rgba(85, 214, 208, 0.15); border: 1px solid #55D6D0; color: #55D6D0; border-radius: 20px; font-size: 12px; font-weight: 700; margin-bottom: 20px; }
    .cta-btn { display: inline-block; padding: 14px 28px; background: #0284c7; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 15px; margin: 24px 0; }
    .footer { padding: 20px 24px; background-color: #0d1723; border-top: 1px solid #1e293b; text-align: center; font-size: 11px; color: #64748b; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="title">Work<span>Ledger</span></div>
      <div class="subtitle">Verified Work. Earned Credit.</div>
    </div>
    <div class="body">
      <div class="badge">ACCESS APPROVED</div>
      <h2 style="color: #ffffff; margin-top: 0;">Welcome to WorkLedger</h2>
      <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
        Hello <strong>${recipientName || "Applicant"}</strong>,<br><br>
        Your application for access to WorkLedger has been verified and approved by the institutional administration team.
      </p>
      <div style="background: #18232f; border: 1px solid #293746; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <p style="margin: 4px 0; font-size: 13px; color: #94a3b8;">Approved Role: <strong style="color: #55D6D0;">${roleDisplay}</strong></p>
        ${companyName ? `<p style="margin: 4px 0; font-size: 13px; color: #94a3b8;">Organization: <strong style="color: #ffffff;">${companyName}</strong></p>` : ""}
        <p style="margin: 4px 0; font-size: 13px; color: #94a3b8;">Authorized Email: <strong style="color: #ffffff;">${to}</strong></p>
      </div>
      <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
        To activate your account and set up your confidential password, please click the button below. This activation link expires in <strong>48 hours</strong> and can only be used once.
      </p>
      <div style="text-align: center;">
        <a href="${invitationUrl}" class="cta-btn">Activate Account &amp; Set Password &rarr;</a>
      </div>
      <p style="color: #64748b; font-size: 11px; word-break: break-all;">
        Or paste this link into your browser: <br>${invitationUrl}
      </p>
    </div>
    <div class="footer">
      WorkLedger &bull; Higher Education Internship &amp; Academic Credit Management &bull; Automated Security Dispatch
    </div>
  </div>
</body>
</html>
`.trim();

    sentEmailHistory.push({
        to: to.toLowerCase().trim(),
        type: "INVITATION",
        role,
        invitationUrl,
        sentAt: new Date()
    });

    const isTestEnv = process.env.NODE_ENV === "test";
    const isDevEnv = process.env.NODE_ENV !== "production";

    if (config.isConfigured) {
        try {
            const transporter = getOrCreateSmtpTransporter();
            const info = await transporter.sendMail({
                from: config.from,
                to,
                subject,
                text: textContent,
                html: htmlContent
            });

            return {
                success: true,
                status: "REAL_SMTP_EMAIL_SENT",
                messageId: info.messageId,
                recipient: to,
                isRealEmail: true
            };
        } catch (smtpErr) {
            console.error("[SMTP INVITATION DISPATCH FAILED]:", smtpErr.message);
            if (!isDevEnv && !isTestEnv) {
                return {
                    success: false,
                    status: "SMTP_DISPATCH_ERROR",
                    error: smtpErr.message,
                    recipient: to,
                    isRealEmail: false
                };
            }
        }
    }

    if (isDevEnv || isTestEnv) {
        const simulatedTransporter = nodemailer.createTransport({ jsonTransport: true });
        const info = await simulatedTransporter.sendMail({
            from: config.from,
            to,
            subject,
            text: textContent,
            html: htmlContent
        });

        return {
            success: true,
            status: "DEVELOPMENT_SIMULATION_ONLY",
            messageId: info.messageId,
            recipient: to,
            isRealEmail: false,
            message: "Simulation mode active; email recorded for local inspection."
        };
    }

    return {
        success: false,
        status: "SMTP_CONFIGURATION_MISSING",
        message: "Email service is not configured. Please contact the administrator.",
        recipient: to,
        isRealEmail: false
    };
}

/**
 * Sends a Rejection Notice Email to an applicant whose request was declined
 */
async function sendRejectionNoticeEmail({ to, recipientName, role, rejectionReason, companyName }) {
    const config = getEmailDeliveryConfig();
    const roleLabels = {
        EMPLOYER_ADMIN: "Employer Administrator",
        INDUSTRY_SUPERVISOR: "Industry Supervisor",
        FACULTY_SUPERVISOR: "Faculty Supervisor"
    };
    const roleDisplay = roleLabels[role] || role;
    const subject = `WorkLedger Access Request Update`;

    const textContent = `
Hello ${recipientName || "Applicant"},

Thank you for your interest in WorkLedger.

After reviewing your access request for ${roleDisplay}${companyName ? ` (${companyName})` : ""}, our institutional administrative team was unable to approve the request at this time.

Reason / Feedback:
${rejectionReason || "Requirements not met or organizational credentials could not be verified."}

If you believe this decision was made in error or wish to submit additional verification, please contact the institutional administration desk.

Best regards,
WorkLedger Institutional Administration
`.trim();

    sentEmailHistory.push({
        to: to.toLowerCase().trim(),
        type: "REJECTION",
        role,
        rejectionReason,
        sentAt: new Date()
    });

    const isTestEnv = process.env.NODE_ENV === "test";
    const isDevEnv = process.env.NODE_ENV !== "production";

    if (config.isConfigured) {
        try {
            const transporter = getOrCreateSmtpTransporter();
            const info = await transporter.sendMail({
                from: config.from,
                to,
                subject,
                text: textContent
            });
            return {
                success: true,
                status: "REAL_SMTP_EMAIL_SENT",
                messageId: info.messageId,
                recipient: to,
                isRealEmail: true
            };
        } catch (err) {
            console.error("[SMTP REJECTION NOTICE FAILED]:", err.message);
        }
    }

    if (isDevEnv || isTestEnv) {
        return {
            success: true,
            status: "DEVELOPMENT_SIMULATION_ONLY",
            recipient: to,
            isRealEmail: false
        };
    }

    return {
        success: false,
        status: "SMTP_CONFIGURATION_MISSING",
        recipient: to,
        isRealEmail: false
    };
}

/**
 * Helper for tests to inspect the latest sent OTP for a given email
 */
function getLastSentOtpForTesting(email) {
    const target = email.toLowerCase().trim();
    const matches = sentEmailHistory.filter(h => h.to === target && h.otp);
    return matches.length > 0 ? matches[matches.length - 1].otp : null;
}

/**
 * Helper for tests to inspect the latest sent invitation for a given email
 */
function getLastSentInvitationForTesting(email) {
    const target = email.toLowerCase().trim();
    const matches = sentEmailHistory.filter(h => h.to === target && h.type === "INVITATION");
    return matches.length > 0 ? matches[matches.length - 1] : null;
}

/**
 * Clears the test email history
 */
function clearEmailHistoryForTesting() {
    sentEmailHistory.length = 0;
}

module.exports = {
    sendOtpEmail,
    sendInvitationEmail,
    sendRejectionNoticeEmail,
    verifySmtpConnection,
    getEmailDeliveryConfig,
    resetTransporterCache,
    getLastSentOtpForTesting,
    getLastSentInvitationForTesting,
    clearEmailHistoryForTesting
};
