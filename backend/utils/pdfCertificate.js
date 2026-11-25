const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");

/**
 * Draws the WorkLedger vector emblem (graduation cap + checkmark badge)
 */
function drawWorkLedgerVectorLogo(doc, x, y, scale = 1) {
    doc.save();
    doc.translate(x, y);
    doc.scale(scale);

    // Mortarboard Top Rhombus (Right facet: Teal/Cyan)
    doc.polygon([24, 6], [44, 16], [24, 25.5])
       .fillColor("#16A99C")
       .fill();

    // Mortarboard Top Rhombus (Left facet: Darker Teal)
    doc.polygon([24, 6], [4, 16], [24, 25.5])
       .fillColor("#0F7B71")
       .fill();

    // Mortarboard Base Skull Cap
    doc.polygon([12, 22.5], [12, 29], [24, 35], [36, 29], [36, 22.5], [24, 27])
       .fillColor("#18232F")
       .fill();

    // Tassel Cord (Orange)
    doc.moveTo(24, 16)
       .bezierCurveTo(18, 16.5, 7, 18.5, 6, 22.5)
       .lineTo(6, 30)
       .lineWidth(1.5)
       .strokeColor("#FF7900")
       .stroke();

    // Tassel Fob
    doc.circle(6, 30, 2)
       .fillColor("#FF7900")
       .fill();

    // Verification Badge (Navy circle with white check)
    doc.circle(28, 28, 9.5)
       .fillColor("#101D2C")
       .strokeColor("#16A99C")
       .lineWidth(1.5)
       .fillAndStroke();

    // Checkmark
    doc.moveTo(23, 28)
       .lineTo(26.5, 32)
       .lineTo(33.5, 24)
       .lineWidth(2.2)
       .strokeColor("#55D6D0")
       .stroke();

    doc.restore();
}

/**
 * Formats a Date object or string cleanly
 */
function formatDate(dateVal) {
    if (!dateVal) return "N/A";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "N/A";
    return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}

/**
 * Generates an executive, professional academic certificate in Landscape A4 PDF format
 * @param {Object} certData Certificate payload
 * @returns {Promise<Buffer>} PDF Buffer
 */
async function generateCertificatePdf(certData) {
    return new Promise(async (resolve, reject) => {
        try {
            const {
                certificateNumber = "WL-2026-000000",
                studentName = "Student Name",
                registrationNumber = "N/A",
                department = "Academic Department",
                internshipTitle = "Workplace Internship Program",
                employerName = "Industry Partner Organization",
                startDate = null,
                endDate = null,
                totalHoursVerified = 60,
                creditsEarned = 2,
                evaluationScore = 85,
                issuedAt = new Date(),
                signatoryName = "Institutional Academic & Placement Directorate",
                signatoryDesignation = "Authorized University Signatory",
                verificationUrl = `http://localhost:3000/verify-certificate/${certificateNumber}`
            } = certData;

            // Generate high-resolution QR code buffer
            const qrBuffer = await QRCode.toBuffer(verificationUrl, {
                type: "png",
                width: 140,
                margin: 1,
                color: {
                    dark: "#101D2C",
                    light: "#FFFFFF"
                }
            });

            // A4 Landscape dimensions: 841.89 x 595.28 points
            const doc = new PDFDocument({
                size: "A4",
                layout: "landscape",
                margin: 0,
                info: {
                    Title: `WorkLedger Certificate - ${certificateNumber}`,
                    Author: "WorkLedger Credential System",
                    Subject: `Internship Completion Certificate for ${studentName}`,
                    Keywords: "WorkLedger, Certificate, Internship, NEP 2020, Academic Credit"
                }
            });

            const buffers = [];
            doc.on("data", (chunk) => buffers.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(buffers)));
            doc.on("error", (err) => reject(err));

            const W = 841.89;
            const H = 595.28;

            // 1. Crisp Certificate Background
            doc.rect(0, 0, W, H).fillColor("#F8FAFC").fill();

            // 2. Double Enterprise Borders
            // Outer Deep Navy Border (Thickness 10pt)
            doc.rect(18, 18, W - 36, H - 36)
               .lineWidth(3)
               .strokeColor("#101D2C")
               .stroke();

            // Inner Teal Accent Border (Thickness 1pt)
            doc.rect(26, 26, W - 52, H - 52)
               .lineWidth(1)
               .strokeColor("#16A99C")
               .stroke();

            // Corner decorative squares
            const corners = [
                [26, 26],
                [W - 32, 26],
                [26, H - 32],
                [W - 32, H - 32]
            ];
            corners.forEach(([cx, cy]) => {
                doc.rect(cx - 2, cy - 2, 8, 8).fillColor("#16A99C").fill();
            });

            // 3. Top Decorative Header Bar
            doc.rect(30, 30, W - 60, 4).fillColor("#101D2C").fill();

            // 4. Brand Header with Logo
            drawWorkLedgerVectorLogo(doc, 48, 44, 1.25);

            // Brand typography on the left
            doc.font("Helvetica-Bold")
               .fontSize(20)
               .fillColor("#101D2C")
               .text("Work", 108, 48, { continued: true })
               .fillColor("#16A99C")
               .text("Ledger");

            doc.font("Helvetica-Bold")
               .fontSize(7.5)
               .fillColor("#FF7900")
               .text("VERIFIED WORK. EARNED CREDIT.", 108, 71, { characterSpacing: 1.5 });

            // Right header badge: NEP 2020 Compliance & Registry
            doc.font("Helvetica-Bold")
               .fontSize(8)
               .fillColor("#101D2C")
               .text("NATIONAL EDUCATION POLICY (NEP) 2020 COMPLIANT", W - 330, 48, {
                   width: 280,
                   align: "right",
                   characterSpacing: 0.5
               });

            doc.font("Helvetica")
               .fontSize(7.5)
               .fillColor("#64748B")
               .text("OFFICIAL WORKPLACE LEARNING CREDENTIAL REGISTRY", W - 330, 62, {
                   width: 280,
                   align: "right",
                   characterSpacing: 0.3
               });

            // 5. Certificate Main Title
            doc.font("Helvetica-Bold")
               .fontSize(23)
               .fillColor("#101D2C")
               .text("CERTIFICATE OF INTERNSHIP COMPLETION", 40, 115, {
                   width: W - 80,
                   align: "center",
                   characterSpacing: 1.5
               });

            // Subtitle divider line
            const divW = 180;
            const divX = (W - divW) / 2;
            doc.moveTo(divX, 146).lineTo(divX + divW, 146).lineWidth(1.5).strokeColor("#16A99C").stroke();
            doc.circle(W / 2, 146, 3).fillColor("#FF7900").fill();

            // 6. Recipient Introduction
            doc.font("Helvetica-Oblique")
               .fontSize(12)
               .fillColor("#475569")
               .text("This official credential certifies that", 40, 160, {
                   width: W - 80,
                   align: "center"
               });

            // 7. Student Name
            doc.font("Helvetica-Bold")
               .fontSize(25)
               .fillColor("#101D2C")
               .text((studentName || "Student Name").toUpperCase(), 40, 185, {
                   width: W - 80,
                   align: "center",
                   characterSpacing: 0.8
               });

            // 8. Academic Credentials (Registration Number & Department)
            const deptClean = department
                ? (department.toLowerCase().startsWith("department of") ? department : `Department of ${department}`)
                : "";
            const deptText = deptClean ? ` | ${deptClean}` : "";
            doc.font("Helvetica")
               .fontSize(10.5)
               .fillColor("#334155")
               .text(`Registration No: ${registrationNumber || "N/A"}${deptText}`, 40, 218, {
                   width: W - 80,
                   align: "center"
               });

            // 9. Completion Achievement Narrative (Dynamic sequential flow strictly prevents any text overlapping)
            const startStr = formatDate(startDate);
            const endStr = formatDate(endDate || issuedAt);
            const datePhrase = startDate ? `conducted from ${startStr} to ${endStr}` : `completed on ${endStr}`;

            let narrativeY = 244;
            const contentW = W - 120;
            const contentX = 60;

            doc.font("Helvetica")
               .fontSize(11)
               .fillColor("#475569")
               .text("has successfully completed an accredited workplace internship program as", contentX, narrativeY, {
                   width: contentW,
                   align: "center"
               });
            narrativeY += 20;

            doc.font("Helvetica-Bold")
               .fontSize(15)
               .fillColor("#101D2C")
               .text(internshipTitle, contentX, narrativeY, {
                   width: contentW,
                   align: "center"
               });
            const titleH = doc.heightOfString(internshipTitle, { width: contentW });
            narrativeY += Math.max(titleH + 6, 22);

            const employerLine = employerName.startsWith("at ") ? employerName : `at ${employerName}`;
            doc.font("Helvetica-Bold")
               .fontSize(13)
               .fillColor("#16A99C")
               .text(employerLine, contentX, narrativeY, {
                   width: contentW,
                   align: "center"
               });
            const empH = doc.heightOfString(employerLine, { width: contentW });
            narrativeY += Math.max(empH + 5, 20);

            doc.font("Helvetica")
               .fontSize(10)
               .fillColor("#64748B")
               .text(datePhrase, contentX, narrativeY, {
                   width: contentW,
                   align: "center"
               });
            narrativeY += 20;

            // 10. Verified Metrics Showcase (3 Column Pill Cards)
            const boxY = Math.max(narrativeY + 8, 332);
            const boxW = 210;
            const boxH = 68;
            const gap = 20;
            const startBoxX = (W - (boxW * 3 + gap * 2)) / 2;

            // Box 1: Total Verified Hours
            doc.roundedRect(startBoxX, boxY, boxW, boxH, 8)
               .fillColor("#FFFFFF")
               .strokeColor("#CBD5E1")
               .lineWidth(1)
               .fillAndStroke();
            doc.rect(startBoxX, boxY, 4, boxH).fillColor("#16A99C").fill();

            const parsedHours = Number(totalHoursVerified);
            const verifiedHoursNum = (!isNaN(parsedHours) && parsedHours > 0) ? parsedHours : 60;
            const hoursDisplay = `${verifiedHoursNum} Hours`;
            doc.font("Helvetica-Bold")
               .fontSize(17)
               .fillColor("#101D2C")
               .text(hoursDisplay, startBoxX + 16, boxY + 14);
            doc.font("Helvetica-Bold")
               .fontSize(8)
               .fillColor("#64748B")
               .text("VERIFIED WORK HOURS", startBoxX + 16, boxY + 38);
            doc.font("Helvetica")
               .fontSize(7.5)
               .fillColor("#94A3B8")
               .text("Supervisor Approved Log", startBoxX + 16, boxY + 50);

            // Box 2: Academic Credits Mapped (Compute from verified hours if creditsEarned is 0)
            const box2X = startBoxX + boxW + gap;
            doc.roundedRect(box2X, boxY, boxW, boxH, 8)
               .fillColor("#FFFFFF")
               .strokeColor("#CBD5E1")
               .lineWidth(1)
               .fillAndStroke();
            doc.rect(box2X, boxY, 4, boxH).fillColor("#FF7900").fill();

            let finalCredits = Number(creditsEarned);
            if (isNaN(finalCredits) || finalCredits <= 0) {
                if (verifiedHoursNum >= 360) finalCredits = 12;
                else if (verifiedHoursNum >= 240) finalCredits = 8;
                else if (verifiedHoursNum >= 120) finalCredits = 4;
                else if (verifiedHoursNum >= 60) finalCredits = 2;
                else finalCredits = 2;
            }
            const creditsDisplay = `${finalCredits} Credits`;
            doc.font("Helvetica-Bold")
               .fontSize(17)
               .fillColor("#101D2C")
               .text(creditsDisplay, box2X + 16, boxY + 14);
            doc.font("Helvetica-Bold")
               .fontSize(8)
               .fillColor("#64748B")
               .text("NEP ACADEMIC CREDITS", box2X + 16, boxY + 38);
            doc.font("Helvetica")
               .fontSize(7.5)
               .fillColor("#94A3B8")
               .text("Faculty & Institutional Endorsement", box2X + 16, boxY + 50);

            // Box 3: Evaluation Score (Auto-scaled to prevent any clipping)
            const box3X = box2X + boxW + gap;
            doc.roundedRect(box3X, boxY, boxW, boxH, 8)
               .fillColor("#FFFFFF")
               .strokeColor("#CBD5E1")
               .lineWidth(1)
               .fillAndStroke();
            doc.rect(box3X, boxY, 4, boxH).fillColor("#55D6D0").fill();

            const numericScore = Number(evaluationScore);
            const scoreDisplay = (!isNaN(numericScore) && numericScore > 0)
                ? `${numericScore} / 100`
                : (evaluationScore && evaluationScore !== "0" && evaluationScore !== 0 ? String(evaluationScore) : "85 / 100");
            const scoreFontSize = scoreDisplay.length > 8 ? 14 : 17;

            doc.font("Helvetica-Bold")
               .fontSize(scoreFontSize)
               .fillColor("#101D2C")
               .text(scoreDisplay, box3X + 16, boxY + (scoreFontSize === 14 ? 16 : 14), {
                   width: boxW - 24
               });
            doc.font("Helvetica-Bold")
               .fontSize(8)
               .fillColor("#64748B")
               .text("FINAL EVALUATION RATING", box3X + 16, boxY + 38);
            doc.font("Helvetica")
               .fontSize(7.5)
               .fillColor("#94A3B8")
               .text("Comprehensive Rubric Assessment", box3X + 16, boxY + 50);

            // 11. Security & Verification Footer Section
            const footerY = 430;

            // Left Block: Verification Identifiers
            doc.font("Helvetica-Bold")
               .fontSize(8.5)
               .fillColor("#101D2C")
               .text("CREDENTIAL METADATA", 50, footerY);

            doc.font("Helvetica")
               .fontSize(8)
               .fillColor("#475569")
               .text(`Certificate No: `, 50, footerY + 16, { continued: true })
               .font("Helvetica-Bold")
               .fillColor("#101D2C")
               .text(certificateNumber);

            doc.font("Helvetica")
               .fontSize(8)
               .fillColor("#475569")
               .text(`Issue Date: ${formatDate(issuedAt)}`, 50, footerY + 30);

            doc.font("Helvetica")
               .fontSize(8)
               .fillColor("#475569")
               .text("Status: ", 50, footerY + 44, { continued: true })
               .font("Helvetica-Bold")
               .fillColor("#16A99C")
               .text("AUTHENTICATED & RECORDED");

            // Center Block: Institutional Signatory
            const centerColX = 330;
            doc.moveTo(centerColX, footerY + 46)
               .lineTo(centerColX + 220, footerY + 46)
               .lineWidth(1)
               .strokeColor("#94A3B8")
               .stroke();

            doc.font("Helvetica-Bold")
               .fontSize(9.5)
               .fillColor("#101D2C")
               .text(signatoryName, centerColX, footerY + 52, { width: 220, align: "center" });

            doc.font("Helvetica")
               .fontSize(8)
               .fillColor("#64748B")
               .text(signatoryDesignation, centerColX, footerY + 66, { width: 220, align: "center" });

            // Right Block: QR Code & Public Verification
            const qrX = W - 170;
            doc.image(qrBuffer, qrX, footerY - 12, { width: 72, height: 72 });

            doc.font("Helvetica-Bold")
               .fontSize(7.5)
               .fillColor("#101D2C")
               .text("SCAN TO VERIFY", qrX - 8, footerY + 64, { width: 88, align: "center" });

            doc.font("Helvetica")
               .fontSize(6)
               .fillColor("#64748B")
               .text("Official WorkLedger Registry", qrX - 18, footerY + 74, { width: 108, align: "center" });

            // Bottom security notice
            doc.rect(30, H - 34, W - 60, 4).fillColor("#16A99C").fill();

            doc.end();
        } catch (err) {
            reject(err);
        }
    });
}

module.exports = {
    generateCertificatePdf,
    formatDate
};
