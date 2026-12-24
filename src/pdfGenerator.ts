import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface OfferRecord {
  id?: string | number;
  name: string;
  address?: string;
  email?: string;
  designation: string;
  department?: string;
  level?: string;
  location?: string;
  empCode?: string;
  doj: string;
  issueDate?: string;
  contractEndDate?: string;
  employmentType: 'Permanent' | 'FTC';
  annualFctc: number; // Annual Fixed CTC (for Permanent) OR Monthly Professional Fees (for FTC if annualFctc is used that way — we handle both safely)
  monthlyFee?: number; // Optional explicit monthly professional fee for FTC
  variableCtc?: number;
}

const TEAL: [number, number, number] = [18, 114, 133]; // #127285
const DARK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];

const PAGE_WIDTH = 210;
const MARGIN_X = 16;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const PAGE_BOTTOM_LIMIT = 262;

const HOLIDAYS_2026 = [
  ['January', '01-01-2026', 'Thursday', 'New Year'],
  ['January', '15-01-2026', 'Thursday', 'Makara Sankranti'],
  ['January', '26-01-2026', 'Monday', 'Republic Day'],
  ['March', '19-03-2026', 'Thursday', 'Chandramana Ugadi'],
  ['April', '03-04-2026', 'Friday', 'Good Friday'],
  ['April', '14-04-2026', 'Tuesday', 'Dr. B R Ambedkar Jayanthi'],
  ['May', '01-05-2026', 'Friday', 'May Day'],
  ['May', '28-05-2026', 'Thursday', 'Bakrid'],
  ['June', '26-06-2026', 'Friday', 'Last day of Muharram'],
  ['August', '26-08-2026', 'Wednesday', 'Eid-Milad/ Thiru Onam'],
  ['September', '14-09-2026', 'Monday', 'Ganesh Chaturthi'],
  ['October', '02-10-2026', 'Friday', 'Gandhi Jayanthi'],
  ['October', '21-10-2026', 'Wednesday', 'Vijayadashami'],
  ['November', '10-11-2026', 'Tuesday', 'Balipadyami & Deepavali'],
  ['December', '25-12-2026', 'Friday', 'Christmas'],
];

function fmtINR(val: number): string {
  return Math.round(val).toLocaleString('en-IN');
}

function calcPermCTC(annualFctc: number) {
  const basicAnnual = Math.round(annualFctc * 0.5);
  const hraAnnual = Math.round(basicAnnual * 0.5);
  const pfAnnual = Math.round(basicAnnual * 0.12);
  const gratuityAnnual = Math.round(basicAnnual * 0.0481);
  const ltaAnnual = Math.round(basicAnnual / 12);
  const baseAnnual = annualFctc - pfAnnual - gratuityAnnual;
  const supplementaryAnnual = Math.max(0, baseAnnual - basicAnnual - hraAnnual - ltaAnnual);
  const takeHomeAnnual = basicAnnual + hraAnnual + supplementaryAnnual - pfAnnual;

  return {
    basicAnnual,
    basicMonthly: basicAnnual / 12,
    hraAnnual,
    hraMonthly: hraAnnual / 12,
    supplementaryAnnual,
    supplementaryMonthly: supplementaryAnnual / 12,
    ltaAnnual,
    ltaMonthly: ltaAnnual / 12,
    baseAnnual,
    baseMonthly: baseAnnual / 12,
    pfAnnual,
    pfMonthly: pfAnnual / 12,
    gratuityAnnual,
    gratuityMonthly: gratuityAnnual / 12,
    annualFctc,
    monthlyFctc: annualFctc / 12,
    takeHomeAnnual,
    takeHomeMonthly: takeHomeAnnual / 12,
  };
}

const HEADER_HEIGHT = 52; // Matches your 19.3 x 6.03 cm Word header nicely

function addActivusHeader(doc: jsPDF) {
  try {
    doc.addImage('/logos/letterhead-header.png', 'PNG', 0, 0, PAGE_WIDTH, HEADER_HEIGHT);
  } catch {
    doc.setFillColor(...TEAL);
    doc.rect(0, 0, PAGE_WIDTH, 16, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('ACTIVUS INDUSTRIAL DESIGN & BUILD PRIVATE LIMITED', MARGIN_X, 9.5);
  }
  doc.setTextColor(...DARK);
}

function ensureSpace(doc: jsPDF, y: number, needed = 12): number {
  if (y + needed > PAGE_BOTTOM_LIMIT) {
    doc.addPage();
    addActivusHeader(doc);
    return HEADER_HEIGHT + 4; // 56mm — clears the header cleanly
  }
  return y;
}

const FOOTER_HEIGHT = 28; // Proportional height for your wide footer strip

function addActivusFooter(doc: jsPDF, pageNum?: number, totalPages?: number) {
  const footerY = 297 - FOOTER_HEIGHT; // A4 height is 297mm -> 269mm

  try {
    doc.addImage('/logos/letterhead-footer.png', 'JPEG', 0, footerY, PAGE_WIDTH, FOOTER_HEIGHT);
  } catch {
    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.4);
    doc.line(MARGIN_X, 281, PAGE_WIDTH - MARGIN_X, 281);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      'Activus Industrial Design & Build Pvt. Ltd. | Rahmania Towers, JP Nagar 4th Phase, Bengaluru',
      MARGIN_X,
      286
    );
  }

  // Page number cleanly above the footer image
  if (pageNum && totalPages) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`Page ${pageNum} of ${totalPages}`, PAGE_WIDTH - MARGIN_X, footerY - 2, { align: 'right' });
  }
}

function stampAllFooters(doc: jsPDF) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    addActivusFooter(doc, i, total);
  }
}

function writeParagraph(
  doc: jsPDF,
  text: string,
  y: number,
  options?: { fontSize?: number; bold?: boolean; spaceAfter?: number; color?: [number, number, number] }
): number {
  const fontSize = options?.fontSize ?? 9.5;
  const lineHeight = fontSize * 0.44;
  doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(...(options?.color ?? DARK));

  const lines = doc.splitTextToSize(text, CONTENT_WIDTH);
  for (const line of lines) {
    y = ensureSpace(doc, y, lineHeight + 2);
    doc.text(line, MARGIN_X, y);
    y += lineHeight;
  }
  return y + (options?.spaceAfter ?? 3);
}

function writeBullet(doc: jsPDF, text: string, y: number, fontSize = 9.2): number {
  const lineHeight = fontSize * 0.44;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(...DARK);

  const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 6);
  lines.forEach((line: string, idx: number) => {
    y = ensureSpace(doc, y, lineHeight + 2);
    if (idx === 0) {
      doc.text('•', MARGIN_X + 1.5, y);
    }
    doc.text(line, MARGIN_X + 6, y);
    y += lineHeight;
  });
  return y + 1.5;
}

function writeSectionTitle(doc: jsPDF, title: string, y: number): number {
  y = ensureSpace(doc, y, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...TEAL);
  doc.text(title, MARGIN_X, y);
  y += 5;
  doc.setTextColor(...DARK);
  return y;
}

// =========================================================================
// 1. PERMANENT EMPLOYEE OFFER LETTER
// =========================================================================
export function generateOfferLetterPDF(offer: OfferRecord) {
  const doc = new jsPDF('p', 'mm', 'a4');
  addActivusHeader(doc);

  let y = 56;
  const issueDate = offer.issueDate || 'Friday, November 20, 2026';
  const ctc = calcPermCTC(offer.annualFctc || 840000);
  const vctc = offer.variableCtc || 0;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...TEAL);
  doc.text('OFFER LETTER', PAGE_WIDTH / 2, y, { align: 'center' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK);
  doc.text(`Letter issue date (${issueDate})`, MARGIN_X, y);
  y += 8;

  y = writeParagraph(doc, `Dear ${offer.name},`, y, { bold: true, spaceAfter: 4 });
  y = writeParagraph(
    doc,
    'We are pleased to extend this offer of Confirmed Employment to you on behalf of Activus Industrial Design & Build Pvt Ltd.',
    y,
    { spaceAfter: 4 }
  );

  y = writeParagraph(doc, `Designation: ${offer.designation}`, y, { bold: true, spaceAfter: 1.5 });
  y = writeParagraph(doc, `Function: ${offer.department || 'Operations'}`, y, { bold: true, spaceAfter: 1.5 });
  y = writeParagraph(doc, `Location: ${offer.location || 'Corporate (Bengaluru)'}`, y, { bold: true, spaceAfter: 4 });

  y = writeParagraph(
    doc,
    'In line with our discussions, please find below our offer to you, as per Activus- Total Rewards philosophy.',
    y,
    { spaceAfter: 3 }
  );

  y = writeSectionTitle(doc, 'Compensation:', y);
  y = writeParagraph(doc, 'The CTC break-up for a Confirmed Permanent employee is as follows:', y, { spaceAfter: 3 });

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    theme: 'grid',
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.2, textColor: DARK },
    head: [['Compensation Details', 'Per Annum', 'Per Month']],
    body: [
      ['Scenario', 'Current Actuals', 'Current Actuals'],
      ['Financial Year', '2026-27', '2026-27'],
      [{ content: 'A. Monthly Emoluments', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Basic Salary', fmtINR(ctc.basicAnnual), fmtINR(ctc.basicMonthly)],
      [{ content: 'B. Allowances', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['House Rent Allowance (50%)', fmtINR(ctc.hraAnnual), fmtINR(ctc.hraMonthly)],
      ['Supplementary Allowance', fmtINR(ctc.supplementaryAnnual), fmtINR(ctc.supplementaryMonthly)],
      [{ content: 'Reimbursement', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Leave Travel Allowance *', fmtINR(ctc.ltaAnnual), fmtINR(ctc.ltaMonthly)],
      [{ content: 'Base Salary', styles: { fontStyle: 'bold' } }, { content: fmtINR(ctc.baseAnnual), styles: { fontStyle: 'bold' } }, { content: fmtINR(ctc.baseMonthly), styles: { fontStyle: 'bold' } }],
      [{ content: 'D. Retirement Benefits', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Employer - PF (12%)', fmtINR(ctc.pfAnnual), fmtINR(ctc.pfMonthly)],
      ['Gratuity - (4.81%)', fmtINR(ctc.gratuityAnnual), fmtINR(ctc.gratuityMonthly)],
      [{ content: 'Fixed Cost to Company', styles: { fontStyle: 'bold' } }, { content: fmtINR(ctc.annualFctc), styles: { fontStyle: 'bold' } }, { content: fmtINR(ctc.monthlyFctc), styles: { fontStyle: 'bold' } }],
      ['Take Home (FCTC)', fmtINR(ctc.takeHomeAnnual), fmtINR(ctc.takeHomeMonthly)],
      ['VCTC or Annual Incentive', fmtINR(vctc), fmtINR(vctc / 12)],
      ['FCTC or Fixed cost to Company', fmtINR(ctc.annualFctc), fmtINR(ctc.monthlyFctc)],
      [
        { content: 'Annual TCC (FCTC+VCTC)', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
        { content: fmtINR(ctc.annualFctc + vctc), styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
        { content: fmtINR((ctc.annualFctc + vctc) / 12), styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 5;
  y = writeParagraph(doc, '*LTA is paid annually along with March payout.', y, { fontSize: 8.5, color: MUTED, spaceAfter: 4 });
  y = writeParagraph(
    doc,
    `Please note that the offer stands valid subject to your joining us on or before ${offer.doj}. Please note that the first salary for those who join after the 10th will be processed in following month's payroll cycle.`,
    y,
    { spaceAfter: 4 }
  );
  y = writeParagraph(
    doc,
    "Important: This offer document may be considered as an official one for all purposes. The above offer is deemed to be conditional subject to fulfilment of the following as per the company's policies:",
    y,
    { spaceAfter: 2 }
  );
  y = writeBullet(doc, 'Your being examined and found to be medically fit for employment (as per the Company policies)', y);
  y = writeBullet(doc, 'Submission of all necessary documents (Resignation Letter, Relieving Letter, Education, Work Experience etc.)', y);
  y = writeBullet(doc, 'Successful completion of background verification (as per Company policies)', y);
  y += 2;
  y = writeParagraph(
    doc,
    'We request you to reply to this email (hr@activusdesignbuild.in) to confirm your acceptance of this offer marked to the undersigned. Your appointment letter will be handed over to you the day you join us and complete all necessary joining formalities. Kindly note that this offer stands valid only in case the facts stated in Activus Employment Data Format and the credential submitted found verified for its correctness either directly by Activus or by a third party deployed by Activus.',
    y,
    { spaceAfter: 4 }
  );
  y = writeParagraph(doc, 'At Activus we are extremely passionate about our work, and we look forward to having you in our team.', y, { spaceAfter: 3 });
  y = writeParagraph(doc, 'If there are any clarifications, please do not hesitate to contact me.', y, { spaceAfter: 6 });

  y = ensureSpace(doc, y, 28);
  y = writeParagraph(doc, 'Regards,', y, { spaceAfter: 8 });
  y = writeParagraph(doc, 'Kavitha Anand', y, { bold: true, spaceAfter: 1 });
  y = writeParagraph(doc, 'CHRO - Legal & Compliance', y, { spaceAfter: 1 });
  y = writeParagraph(doc, 'Activus Industrial Design and Build Pvt Ltd', y, { spaceAfter: 6 });

  y = writeParagraph(
    doc,
    'The information contained in this message is proprietary and confidential for internal use only. Copyright@2026. All rights reserved by Activus Industrial Design & Build Pvt Ltd.',
    y,
    { fontSize: 7.5, color: MUTED }
  );

  stampAllFooters(doc);
  doc.save(`Offer Letter - ${offer.name}.pdf`);
}

// =========================================================================
// 2. PERMANENT EMPLOYEE APPOINTMENT LETTER (FULL VERBATIM)
// =========================================================================
export function generateAppointmentLetterPDF(offer: OfferRecord) {
  if (offer.employmentType === 'FTC') {
    generateFTCAppointmentLetterPDF(offer);
    return;
  }

  const doc = new jsPDF('p', 'mm', 'a4');
  addActivusHeader(doc);
  let y = 56;

  const issueDate = offer.issueDate || offer.doj || 'Monday, 23rd November 2026';
  const ctc = calcPermCTC(offer.annualFctc || 840000);
  const vctc = offer.variableCtc || 0;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...TEAL);
  doc.text('Appointment Letter', PAGE_WIDTH / 2, y, { align: 'center' });
  y += 8;

  y = writeParagraph(doc, issueDate, y, { bold: true, spaceAfter: 4 });
  y = writeParagraph(doc, `Dear ${offer.name},`, y, { bold: true, spaceAfter: 4 });

  y = writeParagraph(
    doc,
    `We are very pleased to offer you employment with us as ${offer.designation}, with effect from DOJ (${offer.doj}). You will be subject to the detailed terms that are mentioned in this letter of employment. You will also be governed by the policies, rules and regulations of the Company, as may be amended and modified from time to time.`,
    y
  );
  y = writeParagraph(
    doc,
    'Accordingly, please sign and return a copy of this letter of appointment together with the attached Annexure “A” which is the assignment of Trademarks and IPRs to the Company, the non-disclosure undertaking which is enclosed as Annexure “B”. Please initial each page of this letter.',
    y
  );
  y = writeParagraph(
    doc,
    'We thank you in advance for your attention and cooperation in completing and returning these documents as soon as possible. Upon your signature and return to us, this letter of employment will be treated as an employment agreement between you and us, and the terms and conditions of this letter of employment shall govern your employment with us.',
    y
  );
  y = writeParagraph(
    doc,
    'It is a pleasure to welcome you as a member of our company. We are confident that your employment with us will prove mutually beneficial and rewarding, and we look forward to having you join us.',
    y
  );
  y = writeParagraph(doc, 'The following terms will govern your employment agreement with us:', y, { bold: true });

  y = writeSectionTitle(doc, '1. COMMENCEMENT DATE', y);
  y = writeParagraph(
    doc,
    `Your appointment as Company’s full-time employee shall be effective from the date of your joining which shall be on or before DOJ - ${offer.doj}. It may be noted that if you do not report for work on or before the date specified above, it shall be deemed that you are not interested in joining the Company and this letter of Employment shall stand automatically withdrawn with effect from one week of the said date.`,
    y
  );

  y = writeSectionTitle(doc, '2. REMUNERATION', y);
  y = writeParagraph(doc, 'Your total gross salary will be as per Annexure “C”.', y);

  y = writeSectionTitle(doc, '3. PROBATION AND CONFIRMATION', y);
  y = writeBullet(doc, 'You will be on probation for a period of Six (6) months from your date of joining. During this period, your performance, conduct, attendance, and overall suitability for the role will be reviewed by the Company.', y);
  y = writeBullet(doc, 'The probation period may be extended at the sole discretion of the Company if your performance is found unsatisfactory or requires further evaluation.', y);
  y = writeBullet(doc, 'Your services will be confirmed in writing upon the successful completion of the probation period, subject to your performance meeting the standards expected by the Company.', y);
  y = writeBullet(doc, 'During the probation period, either party may terminate this appointment by giving Thirty (30) days written notice or salary in lieu thereof.', y);
  y = writeBullet(doc, 'Upon confirmation, your employment shall continue until terminated in accordance with the terms of this letter or Company policy.', y);

  y = writeSectionTitle(doc, '4. RETIREMENT AGE', y);
  y = writeParagraph(
    doc,
    'The age of retirement of an employee from Company service is Sixty (60) years. You shall however, during your employment remain medically fit for the work for which you have been employed. As to whether an employee is medically fit, is an issue which will be professionally determined by the Company, and the employee shall be bound by such determination. You will accordingly undergo periodic medical examinations as and when intimated to you by the Company.',
    y
  );

  y = writeSectionTitle(doc, '5. TAXATION', y);
  y = writeParagraph(
    doc,
    'It is your responsibility to meet all requirements under the Indian tax laws, including tax compliance and filing of tax returns. The Company will withhold income tax, professional tax and other statutory deductions as per the applicable laws. Any penalties and or interest due to tax, which is caused by your failure to provide the Company with relevant information or failure to file the tax return, will be your responsibility.',
    y
  );

  y = writeSectionTitle(doc, '6. LOCATION OF EMPLOYMENT AND TRANSFER', y);
  y = writeParagraph(
    doc,
    'During the period of employment with the Company, the Company may at any time, in its sole discretion, transfer you to any other department of the Company or to any other subsidiary or affiliate of Activus or to any other location of Activus. In such an event, the terms and conditions governing your service shall be those applicable at the location of the transfer or those as applicable to employees of such subsidiary or affiliate, as the case may be. Your refusal to transfer may be regarded as a breach of your contract of employment and would lead to summary dismissal.',
    y
  );

  y = writeSectionTitle(doc, '7. NOTICE PERIOD', y);
  y = writeBullet(doc, 'During the probation period, either party may terminate this Agreement by giving the other one (1) month’s written notice or salary in lieu thereof.', y);
  y = writeBullet(doc, 'After confirmation of your appointment at the end of your period of probation, this Agreement may be terminated by either party by giving One (1) month written notice.', y);
  y = writeBullet(doc, 'The Company, at its sole discretion, may relieve the Employee before the expiry of the notice period without any financial liability or commitment to allow them to continue in service till the end of the notice period.', y);
  y = writeBullet(doc, 'However, if you fail to provide the required notice as stated herein, or if you fail to work through the said notice period and/or co-operate in satisfactory handover of your work, you shall not be entitled to salary/pay equivalent to the notice period.', y);

  y = writeSectionTitle(doc, '8. TERMINATION WITHOUT NOTICE', y);
  y = writeParagraph(doc, 'The Company reserves the right to terminate your employment without notice or compensation in cases of:', y, { spaceAfter: 1.5 });
  y = writeBullet(doc, 'Breach of confidentiality or trust.', y);
  y = writeBullet(doc, 'Misconduct, negligence, insubordination, or violation of Company policies.', y);
  y = writeBullet(doc, 'Fraud, dishonesty, or misappropriation of Company assets.', y);
  y = writeBullet(doc, 'Conviction of any criminal offence involving moral turpitude.', y);
  y = writeBullet(doc, 'Abandonment of Service: If you remain absent from work continuously for more than Ten (10) working days without prior written approval or intimation, it will be treated as voluntary abandonment of service, and the Company shall have the right to terminate your employment without notice.', y);
  y = writeBullet(doc, 'Company Property: On cessation of your employment, you must immediately return all Company property, including documents, records, equipment, ID cards, laptops, and other assets in your possession. Your full and final settlement will be processed only after clearance of all dues and return of Company property.', y);
  y = writeBullet(doc, 'Severance & Settlement: Upon termination, you will be entitled only to the salary and benefits accrued up to your last working day. Any statutory benefits will be settled in accordance with applicable laws.', y);

  y = writeSectionTitle(doc, '9. NOTICE PERIOD AND BUY-OUT', y);
  y = writeParagraph(doc, 'After confirmation, if the Employee wishes to resign from the services of the Company, the Employee shall provide a One (1) month written notice of resignation in advance.', y);
  y = writeParagraph(doc, 'However, the Company may, at its sole discretion, permit the Employee to buy out the unserved portion of the notice period by paying to the Company an amount equivalent to the Employee’s gross salary (i.e., fixed monthly remuneration) for the number of days of shortfall in the applicable notice period.', y);
  y = writeParagraph(doc, 'Any adjustment of unutilized leave encashment, recoveries, or dues may be made against the notice pay payable by either party.', y);

  y = writeSectionTitle(doc, '10. RESIGNATION', y);
  y = writeParagraph(doc, 'You may resign from the services of the Company by giving written notice to the Company, or salary in lieu thereof, in accordance with the terms of the notice period.', y);
  y = writeParagraph(doc, 'Your resignation shall not be effective unless it is formally accepted in writing by the Company. The Company reserves the right to relieve you from service earlier than the expiry of the notice period, in which case the Company will pay you salary only up to your actual last working day.', y);
  y = writeParagraph(doc, 'During the notice period, you shall:', y, { spaceAfter: 1.5 });
  y = writeBullet(doc, 'Properly hand over all duties, responsibilities, and ongoing work.', y);
  y = writeBullet(doc, 'Train and assist any person nominated by the Company for transition purposes.', y);
  y = writeBullet(doc, 'Return all Company property, including but not limited to ID cards, laptops, mobile devices, documents, data, and other assets, prior to your final settlement.', y);
  y = writeParagraph(doc, 'Any unpaid dues, recoveries, or adjustments (including notice pay, if applicable) will be deducted from or adjusted against your final settlement.', y);
  y = writeParagraph(doc, 'Full & Final Settlement will be processed only after completion of all exit formalities and clearance from relevant departments.', y);

  y = writeSectionTitle(doc, '11. PROCEDURE ON TERMINATION', y);
  y = writeParagraph(
    doc,
    'Upon leaving the service of the Company, you will return all property of the Company/group companies or of any its affiliates, including but not limited to all documents (and copies) created or acquired during the course of your employment. Your full and final settlement shall be subject to you returning the Company’s, group companies’ and/or its affiliate’s properties lying with you, if any.',
    y
  );

  y = writeSectionTitle(doc, '13. CONFIDENTIALITY', y);
  y = writeParagraph(
    doc,
    'You are required to conform to the Company\'s policy regarding disclosure of information and industrial property and consequently, when accepting this offer of appointment, you are requested to sign Annexure "A" attached hereto, which constitutes part of your contract of employment.',
    y
  );

  y = writeSectionTitle(doc, '14. HEALTH AND SAFETY ISSUES', y);
  y = writeParagraph(
    doc,
    'The Company intends to provide a pleasant and healthy work environment. As an employee of the Company, you will be expected to ensure that safety precautions are taken. Smoking is not allowed on the Company’s work premises. The use of illegal drugs is forbidden.',
    y
  );

  y = writeSectionTitle(doc, '15. OTHER EMPLOYMENT AND ASSIGNMENT', y);
  y = writeParagraph(doc, 'The Employee shall not, during or after the term of employment, disclose or misuse any confidential or proprietary information of the Company with any of the Company’s agents, dealers, vendors, suppliers, subcontractors, clients or Business Partners.', y);
  y = writeParagraph(doc, 'The Employee shall not, for a period of twelve (12) months after cessation of employment, solicit or induce any client or employee of the Company with whom the Employee had material dealings during the last twelve (12) months of employment.', y);

  y = writeSectionTitle(doc, '16. POLICIES & PROCEDURES', y);
  y = writeParagraph(
    doc,
    'While in the service of the Company, you will be governed by the Company’s Policies and Processes currently in existence, and those, which may be introduced from time to time hereafter to address changing circumstances and to all common law and statutory provisions, which may be applicable. All policies and procedures of the Company including any modifications thereof shall be deemed to be read, understood and accepted by you. Any act in violation of the policies and procedures of the Company will be deemed to be a breach of the employment contract.',
    y
  );

  y = writeSectionTitle(doc, '17. LAWS OF THE COUNTRY', y);
  y = writeParagraph(
    doc,
    'This letter of employment is governed by and shall be construed and interpreted in accordance with the laws of India and the parties submit to the exclusive jurisdiction of the courts of Bangalore.',
    y
  );

  y = writeSectionTitle(doc, '18. ROLE', y);
  y = writeParagraph(doc, `The executive shall perform tasks that may include but not limited to ${offer.designation} in the company.`, y);

  y = writeSectionTitle(doc, '19. YOUR UNDERTAKINGS', y);
  y = writeParagraph(
    doc,
    'During the period of your employment with the Company, you shall neither give nor accept any gifts or favors from any source/entity. The Company values honesty of intent and purpose in all business transactions with its employees, customers, suppliers, vendors, government agencies, public bodies, media and associates. Equity and fairness shall be the benchmark of Company’s dealings with them. Any violation to the prescribed code of conduct of the Company will be viewed very seriously and will be considered as a breach of contract.',
    y
  );
  y = writeParagraph(
    doc,
    'The Company prides itself as a Company with highest order of ethical conduct in dealing with customers, dealers, vendors, suppliers, subcontractors, staff or the like by whatever name is called. As part of your association with the Company, it is important that you fully understand this philosophy and the policies governing it. You shall maintain utmost discipline and good conduct in your dealing with your colleagues, customers etc., The Company values every employee as an individual and an asset of the Company and will not tolerate any objectionable behavior including however not limiting to verbal abuse, sexual harassment, gender discrimination, misuse of Company’s property, theft, cheating or any such act of any individual or body of individuals.',
    y
  );
  y = writeParagraph(doc, 'You shall, at all times while at the Company’s premises undertake to:', y, { spaceAfter: 1.5 });
  const undertakings = [
    'Act diligently, ethically, soberly and honestly;',
    'Shall not consume or be under the influence of alcohol or use any drug, unless prescribed by a medical practitioner or lawfully available without prescription and used in accordance with directions;',
    'Comply with all occupational health or safety policies of the Company including (but not limited to) those relating to a smoke free environment;',
    'Comply with all procedures, rules, regulations, code of conduct, and lawful directions of the Company in respect of use of its premises, equipment, business ethics or methodology or contact with the staff or customers;',
    'To devote your focused attention, knowledge and skill exclusively to pursue the business and interests of the Company;',
    'Shall not engage or involve in any business apart from the provision of the Services whilst on the Company’s premises or otherwise performing the Services;',
    'Not to commit any criminal offence and not otherwise breach any law or regulation which could adversely affect the interests of the Company or the provisions of the Services;',
    'Not to sexually harass any person;',
    'Unlawfully engage in discriminatory behavior;',
    'Carry and display at all times, the appropriate company identification;',
    'Not otherwise act in any manner which could disrupt or adversely affect the Company’s business reputation, interests or goodwill;',
    'To abide by all the existing and/or future rules, regulations, policies of the Company and all amendment or modification thereto shall be binding on you.',
  ];
  for (const u of undertakings) y = writeBullet(doc, u, y);

  y = writeSectionTitle(doc, '20. PROOF OF QUALIFICATIONS', y);
  y = writeParagraph(
    doc,
    'You are required to present the proof of academic qualifications. If any documentary proof is not genuine or any information supplied by you is incorrect, this could result in summary termination of your employment. The Company shall be free to modify the terms of this Letter and notify you of the same and such amendments shall be binding on you.',
    y
  );

  y = writeSectionTitle(doc, '21. ENTIRE AGREEMENT', y);
  y = writeParagraph(
    doc,
    'This letter contains the entire understanding between yourself and the Company and supersedes any previous agreement and arrangements relating to your employment. Please signify your acceptance of the conditions by signing in the space provided and returning to us the attached copy of this letter. We welcome you to Activus Industrial Design & Build Private Limited and wish you a long and happy work association.',
    y
  );

  y = ensureSpace(doc, y, 40);
  y = writeParagraph(doc, 'Yours sincerely, For Activus Industrial Design & Build Private Limited', y, { spaceAfter: 8 });
  y = writeParagraph(doc, 'Kavitha Anand', y, { bold: true, spaceAfter: 1 });
  y = writeParagraph(doc, 'CHRO – Legal & Compliance', y, { spaceAfter: 6 });

  y = writeSectionTitle(doc, 'Acknowledgement', y);
  y = writeParagraph(
    doc,
    `I, _______________________________________, have read, understood and hereby confirm the acceptance of the foregoing conditions as well as all the policies and procedures of the Company.`,
    y,
    { spaceAfter: 4 }
  );
  y = writeParagraph(doc, 'Signed : _____________________    Dated : _____________________    Place : Bengaluru', y);

  // ANNEXURE A
  doc.addPage();
  addActivusHeader(doc);
  y = 56;
  y = writeSectionTitle(doc, 'ANNEXURE "A"', y);
  y = writeParagraph(
    doc,
    'ASSIGNMENT OF PATENT RIGHTS AND OTHER INTELLECTUAL PROPERTY RIGHTS TO ACTIVUS INDUSTRIAL DESIGN & BUILD PRIVATE LIMITED',
    y,
    { bold: true, spaceAfter: 4 }
  );
  y = writeParagraph(
    doc,
    'I, ___________________________, undertake and agree that I will, free of any consideration, forthwith disclose to Activus Industrial Design & Build Private Limited or its affiliates (hereinafter referred to the “Company”) all discoveries, processes and inventions, made or conceived by me (whether alone or in conjunction with others), whilst I am employed by the Company and during the course and scope of my employment, relating to or useful in any business carried on by the Company or by any company or other legal entity to which the Company provides secretarial and/or technical and/or administrative and/or advisory services. I herewith undertake to assign to the Company all my rights and interest in any such inventions and undertake at the request of the Company to do all such acts and sign all such documents as may be necessary for the Company to file patent applications in respect of such inventions in its name.',
    y
  );
  y = writeParagraph(
    doc,
    'I agree that the Company may make applications at its cost and expense for patents, registered designs and other intellectual property rights, to be obtained in the name of the Company or its nominee(s) in India and in any other country in respect of the said discoveries, processes and inventions. I further agree that I will, free of any consideration, sign all such documents relating to such discoveries, processes and inventions as may be necessary to give effect hereto and further, without charge for my services, I will give the Company or its nominee/s and its patent agents or attorneys all reasonable assistance in preparing applications and drawing claims and, from time to time, upon the request and at the cost and expense of the Company, I will do all things as are required in order to protect the rights of the Company or its nominee(s).',
    y
  );
  y = writeParagraph(
    doc,
    'In the event that I should fail to sign any documents as hereinbefore provided and to hand the same to the Company within seven (7) days after being called upon to do so in writing, then I irrevocably nominate, constitute and appoint any director for the time being of the Company as my true and lawful attorney and agent to do so on my behalf, hereby ratifying, allowing and confirming whatsoever such attorney and agent shall do or cause to be done by virtue of these presents.',
    y
  );
  y = writeParagraph(
    doc,
    'If the Company does not wish to avail itself of any such discoveries, processes and inventions it will advise me thereof in writing and I will then be at liberty to disclose such discoveries, processes and inventions elsewhere and to take out patent and other intellectual property protection in respect thereof in my own name and at my own cost and responsibility, and generally to deal therewith as I may see fit.',
    y
  );
  y = writeParagraph(
    doc,
    'I acknowledge that the copyright in any works, as referred to in the first paragraph of this document, made by me during the course of carrying out my duties with the Company, irrespective of whether such works were made during office hours or otherwise, or were made at the premises of the Company or otherwise, will vest in the Company. I waive in favor of the Company any so-called moral rights which might otherwise accrue to me in any of such works.',
    y,
    { spaceAfter: 8 }
  );
  y = writeParagraph(doc, 'SIGNED : ________________________        DATE : ________________________', y);

  // ANNEXURE B
  doc.addPage();
  addActivusHeader(doc);
  y = 56;
  y = writeSectionTitle(doc, 'ANNEXURE "B"', y);
  y = writeParagraph(doc, 'NON-DISCLOSURE UNDERTAKING', y, { bold: true, spaceAfter: 4 });
  y = writeParagraph(doc, 'I, ________________________, by signature hereunder, hereby acknowledge and accept:', y);
  const ndaPoints = [
    'That during the existence of this contract of employment with Activus Industrial Design & Build Private Limited (hereinafter referred to as "the Company"), information which is of a confidential and protectable nature ("confidential information") will not be disclosed, in the execution of my duties other than to authorize Company officials.',
    'That this confidential information includes, but is not limited to, information and knowledge concerning trade secrets, specifications and data, drawings, photographs, microfilm, memoranda, films and video material, recording tapes, systems, statistics, methods, plans, software and information systems, programmes, intellectual property, licensing arrangements or any other confidential, proprietary or secret commercial, technical, industrial and/or financial information relating to the Company, to my employment with the Company and/or to other companies, enterprises or activities associated with the Company.',
    'That I shall not (save insofar as is necessary and appropriate in the ordinary course of my employment) disclose to any person whatsoever, during the existence of this agreement or thereafter, any information of a confidential and protectable nature, without the prior written consent of the Company.',
    'That I shall not copy or reproduce, or cause to be copied or reproduced, by any means, any confidential information other than for the purpose of my employment with the Company after being authorized or instructed by the Company to do so.',
    'That I shall not disclose any confidential information in any legal proceedings in a court or before any tribunal, or in preparation for such proceedings, unless authorised thereto by the Company or compelled by law to do so.',
    'That I further undertake and agree upon termination of my employment with the Company to hand over to the HR or other authorised official of the Company all property of the Company in my possession or under my control, including but not limited to any papers, drawings, plans, recording tapes, samples, models, computer discs or similar technology, or other equipment or accessories or items in my possession or under my control, which may contain information of a confidential and protectable nature or which relate to or are in any way connected with the business and affairs of the Company or any of its subsidiary companies, or any company with which it is associated or to which it is affiliated, or which are the property of the company.',
    'That I further undertake that after leaving the Company, I shall not directly or indirectly hire anyone from the Company for a period of one year from the date of my leaving.',
    'That I further undertake that after leaving the Company, I shall not directly or indirectly approach any client of the company for business for a period of one year from the date of my leaving.',
    'That the provisions of each paragraph or subparagraph of the agreement are severable from the provisions of the other paragraphs and subparagraphs.',
    'That any breach of this undertaking during my period of employment with the Company will be considered as a serious offence by the Company which may lead to my immediate dismissal.',
    'That any breach of this undertaking during or after the period of my employment with the Company could give rise to legal action being taken against me by the Company.',
    'That my obligations of Confidentiality shall survive the termination of the Employment.',
  ];
  for (const pt of ndaPoints) y = writeBullet(doc, pt, y);
  y += 4;
  y = writeParagraph(doc, 'SIGNED : ____________________________        DATE : ____________________________', y);

  // ANNEXURE C
  doc.addPage();
  addActivusHeader(doc);
  y = 56;
  y = writeSectionTitle(doc, 'ANNEXURE "C" — REMUNERATION', y);
  y = writeParagraph(doc, 'Your annual compensation breakup is mentioned below:', y, { spaceAfter: 3 });

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    theme: 'grid',
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.2, textColor: DARK },
    head: [[{ content: `New Annexure for Net TCC effective from DOJ (${offer.doj})`, colSpan: 3 }]],
    body: [
      ['Name', { content: offer.name, colSpan: 2 }],
      ['Employee Code', { content: offer.empCode || '0XY', colSpan: 2 }],
      ['Designation', { content: offer.designation, colSpan: 2 }],
      ['Level', { content: offer.level || 'XX', colSpan: 2 }],
      ['Location', { content: offer.location || 'Corporate Office – Bengaluru', colSpan: 2 }],
      [{ content: 'Salary Compensation', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } }, { content: 'Per Annum', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } }, { content: 'Per Month', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } }],
      [{ content: 'A. Monthly Emoluments', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Basic Salary', fmtINR(ctc.basicAnnual), fmtINR(ctc.basicMonthly)],
      [{ content: 'B. Allowances', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['House Rent Allowance (50%)', fmtINR(ctc.hraAnnual), fmtINR(ctc.hraMonthly)],
      ['Supplementary Allowance', fmtINR(ctc.supplementaryAnnual), fmtINR(ctc.supplementaryMonthly)],
      [{ content: 'Reimbursement', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Leave Travel Allowance *', fmtINR(ctc.ltaAnnual), fmtINR(ctc.ltaMonthly)],
      ['Base Salary', fmtINR(ctc.baseAnnual), fmtINR(ctc.baseMonthly)],
      [{ content: 'D. Retirement Benefits', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Employer - PF (12%)', fmtINR(ctc.pfAnnual), fmtINR(ctc.pfMonthly)],
      ['Gratuity - (4.81%)', fmtINR(ctc.gratuityAnnual), fmtINR(ctc.gratuityMonthly)],
      ['Fixed Cost to Company', fmtINR(ctc.annualFctc), fmtINR(ctc.monthlyFctc)],
      ['Take Home (FCTC)', fmtINR(ctc.takeHomeAnnual), fmtINR(ctc.takeHomeMonthly)],
      ['VCTC or Annual Incentive', fmtINR(vctc), fmtINR(vctc / 12)],
      ['FCTC or Fixed cost to Company', fmtINR(ctc.annualFctc), fmtINR(ctc.monthlyFctc)],
      [
        { content: 'Annual TCC (FCTC+VCTC)', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
        { content: fmtINR(ctc.annualFctc + vctc), styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
        { content: fmtINR((ctc.annualFctc + vctc) / 12), styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 5;
  y = writeParagraph(
    doc,
    '*Performance Variable would be the paid-out based on your performance. Deductions: Kindly note that statutory deductions like Income Tax and Professional Tax shall be made from your monthly salary. You will be required to submit your income tax declaration. Your monthly salary payment will be computed accordingly.',
    y,
    { fontSize: 8.3, color: MUTED }
  );

  // HR POLICIES & CODE OF CONDUCT
  doc.addPage();
  addActivusHeader(doc);
  y = 56;
  y = writeSectionTitle(doc, 'HR POLICIES & CODE OF CONDUCT', y);

  const policies: [string, string][] = [
    ['Working Days & Hours', 'All employees are required to work based on business needs. Minimum working hours at the office would be 8 hours, inclusive lunch break. Timings are not flexible; the working hours are 10:00 am to 6:00 pm. Employees must discuss their work timings with their respective manager.'],
    ['Calendar Holidays', 'The official holidays are mentioned at the end of this document.'],
    ['Attendance and Leaves', "All employees are eligible for 30 days of paid leave per calendar year (1st January to 31st December). These don't include the calendar holidays. The number of paid leaves will be prorated based on the date of joining. Employees are required to inform their manager about their leaves at least 3 days in advance (except in case of emergencies). Employees are not required to provide any reason to avail these leaves."],
    ['Remote Work', 'All employees are allowed to remotely work from home two days per month and are required to inform their managers at least 2 days in advance (except in case of emergencies). Employees can choose to work from home or remotely as and when required post approval from the manager.'],
    ['Compensation & Salaries', 'Salaries for the current month will be paid by the end of the last working day of the current month. All employees are required to keep their compensation details under extreme confidentiality. Any discussions with other employees (except the employee’s direct manager or HR representative) will be strictly looked down upon and may lead to employee termination.'],
    ['Confidentiality & Intellectual Property', 'During the course of employment at Activus, all partners & employees gain some knowledge and information that is non-public and belongs to Activus. Partners & employees are trusted with maintaining the confidentiality of this valuable information. “Activus information should be used only for company purposes and should not be disclosed to anyone outside of Activus.” Confidential information includes things such as supplier information, Activus technologies, prices & costs, business and marketing plans, internal company communications, and existing and future product information. Even within the company, only those individuals who truly need to know the information to conduct their business should have access to confidential information. If you leave Activus, you must return all company materials and property, and any copies.'],
    ['Termination of Employment', 'All employees must serve their notice period as discussed during employment. In case of failure to adhere to the notice period, the employee will face consequences as fair and appropriate. Employees can be terminated at any time without notice if they fail to comply with the Activus code of conduct.'],
    ['Employee Expenses', 'All employees are only eligible for reimbursements only for business expenses arising from customer or vendor meetings, procurement of materials for business purposes or any directly related business activities. Employees are advised to keep their managers informed in advance for such foreseen expenses.'],
    ['Conflict of Interest', 'The following activities are considered under conflict of interest: (1) Engaging with vendors or suppliers in personal capacity or accepting gifts, entertainment or other courtesies. (2) Engaging with any organisation that is a direct/indirect or potential competitor to Activus. (3) Joining any organisation that is a direct/indirect or potential competitor within one year of mutual or any form of termination of employment with Activus.'],
    ['Diversity, Equality and Inclusion', 'Employment here is based solely upon individual merit and qualifications directly related to professional competence. We strictly prohibit unlawful discrimination or harassment on the basis of race, color, religion, veteran status, national origin, ancestry, pregnancy status, sex, gender identity or expression, age, marital status, mental or physical disability, medical condition, sexual orientation, or any other characteristics protected by law. We also make all reasonable accommodations to meet our obligations under laws protecting the rights of the disabled.'],
    ['Harassment, Discrimination & Bullying', 'We prohibit discrimination, harassment and bullying in any form – verbal, physical, or visual, as discussed more fully in our Policy Against Discrimination, Harassment and Retaliation. If you believe you’ve been bullied, harassed, or discriminated against by anyone at Activus, or by a Activus partner or vendor, we strongly encourage you to immediately report the incident to your supervisor, Human Resources or both. Similarly, supervisors and managers who learn of any such incident should immediately report it to Human Resources. Human Resources will promptly and thoroughly investigate any complaints and take appropriate action.'],
    ['Personal Relationships at Work', 'Certain relationships within Activus may compromise or be seen to compromise your ability to perform your job responsibilities, may create uncomfortable or conflicted positions, and may raise issues of fairness, favouritism, or harassment. Therefore, be mindful of how your relationships within Activus could impact or be perceived by others. Romantic, physical or familial relationships are not permitted between Activus employees or members of the extended workforce where one individual is in a position to exercise authority or supervision over the other. This prohibition includes any situation where one person is in the reporting line of the other.'],
  ];

  for (const [heading, body] of policies) {
    y = writeSectionTitle(doc, heading, y);
    y = writeParagraph(doc, body, y);
  }

  y = writeSectionTitle(doc, 'Our Values: The Activus Way', y);
  y = writeBullet(doc, 'Put the customer first: Always put yourself in the shoes of the customer.', y);
  y = writeBullet(doc, 'Make excellence a habit: Demand high standards from yourself and from those around you.', y);
  y = writeBullet(doc, 'Be crazy resilient: Bad things happen, Adapt, improvise and overcome.', y);
  y = writeBullet(doc, 'Play for the team: Create, inspire and rise together.', y);
  y += 6;
  y = writeParagraph(doc, 'SIGNED : ____________________________        DATE : ____________________________', y);

  // HOLIDAY LIST 2026
  doc.addPage();
  addActivusHeader(doc);
  y = 56;
  y = writeSectionTitle(doc, 'HOLIDAY LIST - 2026', y);
  y = writeParagraph(doc, 'Declaration Of Holiday List Under Karnataka Shops And Commercial Establishment Act', y, { bold: true, spaceAfter: 2 });
  y = writeParagraph(doc, 'Activus Industrial Design & Build Pvt Ltd — List of Holidays Calendar – 2026', y, { spaceAfter: 4 });

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    theme: 'grid',
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: DARK },
    head: [['Month', 'Date', 'Day', 'Holiday']],
    body: HOLIDAYS_2026,
  });

  stampAllFooters(doc);
  doc.save(`Appointment Letter - ${offer.name}.pdf`);
}

// =========================================================================
// 3. FIXED TERM CONTRACT (FTC) APPOINTMENT LETTER
// =========================================================================
export function generateFTCAppointmentLetterPDF(offer: OfferRecord) {
  const doc = new jsPDF('p', 'mm', 'a4');
  addActivusHeader(doc);
  let y = 56;

  const issueDate = offer.issueDate || 'Friday, 6th November 2026';
  const endDate = offer.contractEndDate || '7th May 2027';
  const monthlyFee = offer.monthlyFee ?? (offer.annualFctc ? offer.annualFctc / 12 : 0);
  const tds = Math.round(monthlyFee * 0.01);
  const netPayable = monthlyFee - tds;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...TEAL);
  doc.text('Appointment Letter', PAGE_WIDTH / 2, y, { align: 'center' });
  y += 8;

  y = writeParagraph(doc, issueDate, y, { bold: true, spaceAfter: 3 });
  y = writeParagraph(doc, 'To,', y, { spaceAfter: 1 });
  y = writeParagraph(doc, offer.name, y, { bold: true, spaceAfter: 1 });
  y = writeParagraph(doc, offer.address || offer.location || 'Corporate Office, Bengaluru', y, { spaceAfter: 4 });
  y = writeParagraph(doc, 'Subject: Appointment on Contract', y, { bold: true, spaceAfter: 4 });
  y = writeParagraph(doc, `Dear Mr./Mrs./Ms. ${offer.name},`, y, { bold: true, spaceAfter: 3 });
  y = writeParagraph(
    doc,
    `We are pleased to appoint you in Fixed Term Contract Role for the period of DOJ (${offer.doj}) and end on Contract End Date (${endDate}), on the terms and conditions stipulated hereinbelow:`,
    y,
    { spaceAfter: 4 }
  );

  y = writeSectionTitle(doc, 'TABLE - 1', y);
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    theme: 'grid',
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.3, textColor: DARK },
    head: [[{ content: `Annexure for Net TCC with Effect from DOJ (${offer.doj})`, colSpan: 2 }]],
    body: [
      ['Name', offer.name],
      ['Contract Code', offer.empCode || 'CXXX'],
      ['Functional Designation', offer.designation],
      ['Location', offer.location || 'Corporate Office, Bengaluru'],
      [{ content: 'Professional services component', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } }, { content: 'Per Month', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } }],
      [{ content: 'A. Monthly Emoluments', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['Professional Fees', fmtINR(monthlyFee)],
      [{ content: 'B. Deductions', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }],
      ['1% TDS on Professional fees', fmtINR(tds)],
      [
        { content: 'C. Net Payable = A-B', styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
        { content: fmtINR(netPayable), styles: { fontStyle: 'bold', fillColor: [224, 242, 245] } },
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 6;
  y = writeSectionTitle(doc, 'TABLE - 2', y);
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    theme: 'grid',
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.3, textColor: DARK },
    head: [['Component', 'Per Month']],
    body: [['*Location based expenses', '12,000']],
  });

  y = (doc as any).lastAutoTable.finalY + 4;
  y = writeParagraph(
    doc,
    '*Location based expenses: The company shall provide location-based allowances towards accommodation, travel, and food expenses at the site. Where accommodation is arranged by the company, the applicable amount shall be paid directly to the service provider and shall not be credited to you. You acknowledge and agree that accommodation is strictly subject to availability at the project location and is not a general entitlement under this contract.',
    y,
    { fontSize: 8.5, color: MUTED, spaceAfter: 4 }
  );

  y = writeSectionTitle(doc, 'Terms and Conditions:', y);
  const ftcTerms = [
    'The works shall be assigned as per the requirement of the location aligned with your expertise. The details thereof shall be shared at the site or location.',
    'Your work location can be changed in accordance with the exigency of work and as per the requirement of the company within short notice.',
    'You may avail up to 30 days of approved non-availability from the professional engagement during each calendar year which is limited to 2.5 days per month, subject to reasonable prior intimation to the reporting Manager and the requirements of the assignment.',
    'During your contractual period you are entitled to observe state holiday of base location during your tenure and you will be paid these Holiday part of your overall professional services.',
    'You will be provided company laptop from day one and it should be used only for business and official purpose and the same laptop to be returned post your contractual terms completion and if found damaged during return the cost of the laptop will be deducted during your final settlement.',
    "You are entitled to reimbursement for travel expenses from your base location to the destination, as per the company's travel policy. Please note that any additional expenses such as extra baggage, lounge access, or other incidental charges are not eligible for reimbursement.",
    'Your engagement under this contract shall not be construed as an employee of the Company. You shall not be entitled to any statutory or other benefits applicable to regular employees, except those specifically mentioned in this letter. On expiry or termination of this contract, you shall immediately hand over all Company property, documents, and materials in your possession.',
    `Please note that the offer stands valid subject to your joining us on or before DOJ ${offer.doj}.`,
    "Please note that the first Professional fees for those who join after the 10th will be processed in following month's payroll cycle.",
  ];
  for (const t of ftcTerms) y = writeBullet(doc, t, y);

  y += 2;
  y = writeParagraph(
    doc,
    "Important: These Professional services offer document may be considered as an official one for all intents and purposes. The above Professional services offer is deemed to be conditional subject to fulfilment of the following as per the company's policies:",
    y
  );
  y = writeBullet(doc, 'Your being examined and found to be medically fit for employment (as per the Company policies)', y);
  y = writeBullet(doc, 'Submission of all necessary documents (Resignation Letter, Relieving Letter, Education, Work Experience etc.)', y);
  y = writeBullet(doc, 'Successful completion of background verification (as per Company policies)', y);

  y += 2;
  y = writeParagraph(doc, 'At Activus we are extremely passionate about our work, and we look forward to having you in our team.', y);
  y = writeParagraph(doc, 'If there are any clarifications, please do not hesitate to contact me.', y);
  y = writeParagraph(doc, 'We look forward to a successful collaboration.', y, { spaceAfter: 6 });

  y = ensureSpace(doc, y, 42);
  y = writeParagraph(doc, 'Sincerely,', y, { spaceAfter: 8 });
  y = writeParagraph(doc, 'Kavitha Anand', y, { bold: true, spaceAfter: 1 });
  y = writeParagraph(doc, 'CHRO – Legal & Compliance', y, { spaceAfter: 1 });
  y = writeParagraph(doc, 'Activus Industrial Design & Build Private Limited', y, { spaceAfter: 8 });

  y = writeSectionTitle(doc, 'Acknowledgment by Contractor', y);
  y = writeParagraph(
    doc,
    'I, ________________________________________________________________________, hereby acknowledge receipt and acceptance of this appointment.',
    y,
    { spaceAfter: 5 }
  );
  y = writeParagraph(doc, 'Signature: ______________________        Date: ___________________________', y);

  stampAllFooters(doc);
  doc.save(`FTC Appointment Letter - ${offer.name}.pdf`);
}
// Compatibility aliases for App.tsx
// Compatibility aliases that safely map App.tsx fields to OfferRecord

function normalizeOffer(raw: any): OfferRecord {
  // Check every common field name (camelCase & snake_case)
  const safeName =
    raw.name ||
    raw.candidateName ||
    raw.candidate_name ||
    raw.employeeName ||
    raw.employee_name ||
    raw.empName ||
    raw.emp_name ||
    raw.fullName ||
    raw.full_name ||
    'Candidate';

  const safeDoj =
    raw.doj || raw.joiningDate || raw.joining_date || raw.dateOfJoining || 'TBD';

  const safeFctc = Number(
    raw.annualFctc ?? raw.annual_fctc ?? raw.ctc ?? raw.annualCtc ?? raw.annual_ctc ?? raw.fixedCtc ?? 0
  );

  const safeType: 'Permanent' | 'FTC' =
    String(raw.employmentType || raw.employment_type || raw.type || '').toUpperCase().includes('FTC') ||
    String(raw.employmentType || raw.employment_type || raw.type || '').toUpperCase().includes('CONTRACT')
      ? 'FTC'
      : 'Permanent';

  return {
    ...raw,
    name: String(safeName).trim(),
    designation: String(raw.designation || raw.role || 'Employee'),
    department: raw.department || raw.function || 'Operations',
    location: raw.location || 'Corporate Office, Bengaluru',
    doj: String(safeDoj),
    employmentType: safeType,
    annualFctc: safeFctc,
    monthlyFee: raw.monthlyFee ? Number(raw.monthlyFee) : undefined,
    variableCtc: raw.variableCtc ? Number(raw.variableCtc) : 0,
  };
}

export const downloadOfferPdf = (raw: any) => generateOfferLetterPDF(normalizeOffer(raw));
export const downloadAppointmentPdf = (raw: any) => generateAppointmentLetterPDF(normalizeOffer(raw));