import { jsPDF } from 'jspdf';

export interface OfferForPdf {
  offer_number: string;
  appointment_number?: string;
  employment_type?: string; // 'Permanent' | 'Fixed Term Contract'
  designation: string;
  department: string;
  location: string;
  ctc_total: number;
  original_joining_date: string;
  current_joining_date: string;
  joining_date?: string;
  contract_end_date?: string;
  validity_expires_at: string;
  candidates?: {
    full_name: string;
    personal_email: string;
    contact_number: string;
  };
}

const HOLIDAYS_2026: [string, string, string, string][] = [
  ['January', '01-01-2026', 'Thursday', 'New Year'],
  ['January', '15-01-2026', 'Thursday', 'Makara Sankranti'],
  ['January', '26-01-2026', 'Monday', 'Republic Day'],
  ['March', '19-03-2026', 'Thursday', 'Chandramana Ugadi'],
  ['April', '03-04-2026', 'Friday', 'Good Friday'],
  ['April', '14-04-2026', 'Tuesday', 'Dr. B R Ambedkar Jayanthi'],
  ['May', '01-05-2026', 'Friday', 'May Day'],
  ['May', '28-05-2026', 'Thursday', 'Bakrid'],
  ['June', '26-06-2026', 'Friday', 'Last day of Muharram'],
  ['August', '26-08-2026', 'Wednesday', 'Eid-Milad / Thiru Onam'],
  ['September', '14-09-2026', 'Monday', 'Ganesh Chaturthi'],
  ['October', '02-10-2026', 'Friday', 'Gandhi Jayanthi'],
  ['October', '21-10-2026', 'Wednesday', 'Vijayadashami'],
  ['November', '10-11-2026', 'Tuesday', 'Balipadyami & Deepavali'],
  ['December', '25-12-2026', 'Friday', 'Christmas'],
];

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch('/logos/horizontal-with-tagline-bg-fff-1500x1500.jpg');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function addActivusHeader(doc: jsPDF, title?: string) {
  doc.setFillColor(15, 110, 122); // Activus teal #0f6e7a
  doc.rect(0, 0, 210, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Activus Industrial Design & Build Private Limited', 14, 12);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('One Stop Solution is What We Do', 14, 18.5);

  const logo = await loadLogoDataUrl();
  if (logo) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(156, 3.5, 40, 19, 2, 2, 'F');
    doc.addImage(logo, 'JPEG', 158, 4.5, 36, 17);
  }

  if (title) {
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 14, 38);
  }
}

function addActivusFooter(doc: jsPDF) {
  doc.setDrawColor(203, 213, 225);
  doc.line(14, 275, 196, 275);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'KH-Connect, 4th Floor, #3 Rahmania Towers, 100 Feet Road (15th Cross Road), near Dalmia Circle, J.P. Nagar 4th Phase, Bengaluru 560 078',
    14,
    281,
    { maxWidth: 182 }
  );
  doc.text('contact@activusdesignbuild.in  |  www.activusdesignbuild.in  |  hr@activusdesignbuild.in', 14, 288);
}

function formatINR(amount: number): string {
  return Math.round(amount).toLocaleString('en-IN');
}

function calcPermBreakup(annualCtc: number) {
  const basicAnnual = annualCtc * 0.5;
  const hraAnnual = basicAnnual * 0.5;
  const ltaAnnual = basicAnnual / 12;
  const pfAnnual = basicAnnual * 0.12;
  const gratuityAnnual = basicAnnual * 0.0481;
  const suppAnnual = Math.max(0, annualCtc - (basicAnnual + hraAnnual + ltaAnnual + pfAnnual + gratuityAnnual));
  const baseSalaryAnnual = basicAnnual + hraAnnual + suppAnnual + ltaAnnual;
  const takeHomeAnnual = annualCtc - pfAnnual - gratuityAnnual - ltaAnnual;

  return {
    basicAnnual,
    hraAnnual,
    suppAnnual,
    ltaAnnual,
    baseSalaryAnnual,
    pfAnnual,
    gratuityAnnual,
    fctcAnnual: annualCtc,
    takeHomeAnnual,
  };
}

function drawPermCtcTable(doc: jsPDF, startY: number, annualCtc: number): number {
  const b = calcPermBreakup(annualCtc);
  let y = startY;

  doc.setFillColor(15, 110, 122);
  doc.rect(14, y, 182, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Compensation Details', 17, y + 5);
  doc.text('Per Annum (INR)', 122, y + 5);
  doc.text('Per Month (INR)', 162, y + 5);
  y += 7.5;

  const rows: { label: string; ann?: number; bold?: boolean; section?: boolean }[] = [
    { label: 'A. Monthly Emoluments', section: true },
    { label: 'Basic Salary (50% of FCTC)', ann: b.basicAnnual },
    { label: 'B. Allowances', section: true },
    { label: 'House Rent Allowance (50% of Basic)', ann: b.hraAnnual },
    { label: 'Supplementary Allowance', ann: b.suppAnnual },
    { label: 'Reimbursement', section: true },
    { label: 'Leave Travel Allowance *', ann: b.ltaAnnual },
    { label: 'Base Salary', ann: b.baseSalaryAnnual, bold: true },
    { label: 'D. Retirement Benefits', section: true },
    { label: 'Employer - PF (12% of Basic)', ann: b.pfAnnual },
    { label: 'Gratuity (4.81% of Basic)', ann: b.gratuityAnnual },
    { label: 'Fixed Cost to Company (FCTC)', ann: b.fctcAnnual, bold: true },
    { label: 'Take Home (FCTC excl. PF, Gratuity & LTA)', ann: b.takeHomeAnnual },
    { label: 'VCTC or Annual Incentive', ann: 0 },
    { label: 'Annual TCC (FCTC + VCTC)', ann: b.fctcAnnual, bold: true },
  ];

  doc.setFontSize(8.5);
  rows.forEach((row) => {
    if (row.section) {
      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, 182, 6, 'F');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(row.label, 17, y + 4.2);
      y += 6;
    } else {
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.text(row.label, 17, y + 4.2);
      if (row.ann !== undefined) {
        doc.text(formatINR(row.ann), 125, y + 4.2);
        doc.text(formatINR(row.ann / 12), 165, y + 4.2);
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(14, y + 6, 196, y + 6);
      y += 6;
    }
  });

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(71, 85, 105);
  doc.text('*LTA is paid annually along with March payout. Statutory deductions (IT, PT) apply per law.', 14, y + 5);
  return y + 10;
}

function addParagraph(doc: jsPDF, text: string, y: number, fontSize = 9.2, bold = false): number {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(30, 41, 59);
  const lines = doc.splitTextToSize(text, 182);
  doc.text(lines, 14, y);
  return y + lines.length * (fontSize * 0.44) + 3;
}

export async function downloadOfferPdf(offer: OfferForPdf) {
  const doc = new jsPDF();
  await addActivusHeader(doc, 'OFFER LETTER');

  const name = offer.candidates?.full_name || 'Candidate';
  const doj = offer.current_joining_date || offer.joining_date || '-';
  const issueDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  let y = 46;
  doc.setFontSize(9.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Ref: ${offer.offer_number}`, 14, y);
  doc.text(`Issue Date: ${issueDate}`, 110, y);
  y += 9;

  doc.setFont('helvetica', 'bold');
  doc.text(`Dear ${name},`, 14, y);
  y += 6;

  y = addParagraph(
    doc,
    'We are pleased to extend this offer of Confirmed Employment to you on behalf of Activus Industrial Design & Build Pvt Ltd.',
    y
  );
  doc.setFont('helvetica', 'bold');
  doc.text(`Designation: ${offer.designation}    |    Function: ${offer.department}    |    Location: ${offer.location}`, 14, y);
  y += 7;

  y = addParagraph(
    doc,
    'In line with our discussions, please find below our offer to you, as per Activus Total Rewards philosophy (Financial Year 2026-27):',
    y
  );

  y = drawPermCtcTable(doc, y + 1, Number(offer.ctc_total || 0));

  y = addParagraph(
    doc,
    `Please note that the offer stands valid subject to your joining us on or before ${doj}. The first salary for those who join after the 10th will be processed in the following month's payroll cycle.`,
    y,
    8.8
  );
  y = addParagraph(
    doc,
    'Important: This offer is conditional subject to: (1) medical fitness as per Company policies, (2) submission of all necessary documents (Resignation Letter, Relieving Letter, Education & Work Experience), and (3) successful background verification.',
    y,
    8.8
  );
  y = addParagraph(
    doc,
    'We request you to reply to hr@activusdesignbuild.in to confirm your acceptance. Your appointment letter will be handed over the day you join and complete all necessary joining formalities.',
    y,
    8.8
  );

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Regards,', 14, y);
  y += 11;
  doc.setFont('helvetica', 'bold');
  doc.text('Kavitha Anand', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.text('CHRO – Legal & Compliance', 14, y);
  y += 5;
  doc.text('Activus Industrial Design and Build Pvt Ltd', 14, y);

  addActivusFooter(doc);
  doc.save(`${offer.offer_number.replace(/\//g, '_')}_Offer_Letter.pdf`);
}

export async function downloadAppointmentPdf(offer: OfferForPdf) {
  const isFtc = String(offer.employment_type || '').toLowerCase().includes('contract');
  const aptNumber = offer.appointment_number || offer.offer_number.replace(/^OL-/i, 'AL-');
  const name = offer.candidates?.full_name || 'Employee';
  const doj = offer.current_joining_date || offer.joining_date || '-';
  const issueDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const doc = new jsPDF();

  if (isFtc) {
    // --- FIXED TERM CONTRACT (FTC) APPOINTMENT LETTER ---
    await addActivusHeader(doc, 'APPOINTMENT LETTER (FIXED TERM CONTRACT)');
    let y = 46;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Ref: ${aptNumber}`, 14, y);
    doc.text(`Date: ${issueDate}`, 125, y);
    y += 8;

    doc.setFont('helvetica', 'bold');
    doc.text(`To: ${name}`, 14, y);
    y += 6;
    doc.text('Subject: Appointment on Contract', 14, y);
    y += 7;
    doc.text(`Dear Mr./Mrs./Ms. ${name},`, 14, y);
    y += 6;

    const endStr = offer.contract_end_date ? ` and ending on ${offer.contract_end_date}` : '';
    y = addParagraph(
      doc,
      `We are pleased to appoint you in a Fixed Term Contract Role as ${offer.designation} for the period commencing on ${doj}${endStr}, on the terms and conditions stipulated hereinbelow:`,
      y
    );

    // Table 1: Net TCC
    const annual = Number(offer.ctc_total || 0);
    const monthlyFee = annual / 12;
    const tds = monthlyFee * 0.01;
    const netPay = monthlyFee - tds;

    doc.setFillColor(15, 110, 122);
    doc.rect(14, y, 182, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`TABLE - 1: Annexure for Net TCC (Effective ${doj})`, 17, y + 4.8);
    y += 7;

    const t1Rows: [string, string][] = [
      ['Name / Contract Code', `${name}  |  ${aptNumber}`],
      ['Functional Designation / Location', `${offer.designation}  |  ${offer.location}`],
      ['A. Base Professional Fees (Per Month)', `INR ${formatINR(monthlyFee)}`],
      ['B. Less: 1% TDS on Professional Fees', `INR ${formatINR(tds)}`],
      ['C. Net Payable = A - B (Per Month)', `INR ${formatINR(netPay)}`],
    ];
    t1Rows.forEach(([k, v], i) => {
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', i === 4 ? 'bold' : 'normal');
      doc.text(k, 17, y + 4.5);
      doc.text(v, 115, y + 4.5);
      doc.setDrawColor(226, 232, 240);
      doc.line(14, y + 6.5, 196, y + 6.5);
      y += 6.5;
    });

    y += 4;
    // Table 2: Location Based Expenses
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y, 182, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text('TABLE - 2: *Location Based Expenses (Per Month)', 17, y + 4.5);
    doc.text('INR 12,000', 115, y + 4.5);
    y += 10;

    y = addParagraph(
      doc,
      '*Location based expenses: The company shall provide location-based allowances towards accommodation, travel, and food expenses at the site (subject to availability and policy).',
      y,
      8
    );

    const ftcTerms = [
      'Your work location can be changed in accordance with the exigency of work within short notice.',
      'You may avail up to 30 days of approved non-availability per calendar year (2.5 days/month) with prior intimation.',
      'You will be provided a company laptop for official use, to be returned upon completion of your contract.',
      'This engagement shall not be construed as regular employment; statutory employee benefits do not apply except those stated herein.',
      `This offer stands valid subject to joining on or before ${doj}. First fees for joiners after the 10th are processed next cycle.`,
    ];
    ftcTerms.forEach((t) => {
      y = addParagraph(doc, `• ${t}`, y, 8.2);
    });

    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Kavitha Anand', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text('CHRO – Legal & Compliance | Activus Industrial Design & Build Private Limited', 14, y + 5);

    y += 15;
    doc.setFont('helvetica', 'bold');
    doc.text('Acknowledgment by Contractor', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`I, ${name}, hereby acknowledge receipt and acceptance of this appointment.`, 14, y + 6);
    doc.text('Signature: ______________________     Date: ______________________', 14, y + 16);

    addActivusFooter(doc);
    doc.save(`${aptNumber.replace(/\//g, '_')}_FTC_Appointment_Letter.pdf`);
    return;
  }

  // --- PERMANENT EMPLOYEE APPOINTMENT LETTER ---
  await addActivusHeader(doc, 'APPOINTMENT LETTER');
  let y = 46;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Ref: ${aptNumber}  (Offer: ${offer.offer_number})`, 14, y);
  doc.text(`Date: ${issueDate}`, 125, y);
  y += 8;

  doc.setFont('helvetica', 'bold');
  doc.text(`Dear ${name},`, 14, y);
  y += 6;

  y = addParagraph(
    doc,
    `We are very pleased to offer you employment with us as ${offer.designation}, with effect from ${doj}. Please sign and return a copy of this letter together with Annexure "A" (IP Assignment) and Annexure "B" (Non-Disclosure Undertaking).`,
    y
  );

  const clauses: [string, string][] = [
    ['COMMENCEMENT DATE', `Effective from ${doj}. Failure to join on or before this date leads to automatic withdrawal one week thereafter.`],
    ['REMUNERATION', 'Your total gross salary and annual compensation breakup will be as per Annexure "C".'],
    ['PROBATION & CONFIRMATION', 'Six (6) months probation from DOJ. During probation or after confirmation, either party may terminate with One (1) month written notice or salary in lieu thereof.'],
    ['RETIREMENT AGE', 'The age of retirement from Company service is Sixty (60) years, subject to continued medical fitness.'],
    ['CONFIDENTIALITY & IPR', 'Governed by Annexure "A" (Assignment of IPRs) and Annexure "B" (Non-Disclosure Undertaking).'],
    ['LAWS & JURISDICTION', 'Governed by the laws of India, subject to the exclusive jurisdiction of the courts of Bengaluru.'],
  ];

  clauses.forEach(([heading, body]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(heading, 14, y);
    y += 4.5;
    y = addParagraph(doc, body, y, 8.6);
  });

  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.text('Yours sincerely, For Activus Industrial Design & Build Private Limited', 14, y);
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Kavitha Anand', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.text('CHRO – Legal & Compliance', 14, y + 5);
  y += 15;
  doc.text(`Acknowledgement: I, ${name}, accept the above conditions.   Signed: ______________   Date: ______________`, 14, y);
  addActivusFooter(doc);

  // Page 2: Annexure A & B + Annexure C
  doc.addPage();
  await addActivusHeader(doc, 'ANNEXURES A, B & C');
  y = 44;
  y = addParagraph(doc, 'ANNEXURE "A" — ASSIGNMENT OF PATENT & INTELLECTUAL PROPERTY RIGHTS', y, 9.5, true);
  y = addParagraph(
    doc,
    `I, ${name}, undertake to forthwith disclose and assign to Activus Industrial Design & Build Private Limited all discoveries, processes, inventions, and works made during the course of my employment. Copyright vests in the Company.`,
    y,
    8.5
  );
  y += 2;
  y = addParagraph(doc, 'ANNEXURE "B" — NON-DISCLOSURE UNDERTAKING', y, 9.5, true);
  y = addParagraph(
    doc,
    `I, ${name}, agree not to disclose, copy, or reproduce any confidential or proprietary information during or after employment. For one (1) year after leaving, I shall not solicit or hire any Company employee or client.`,
    y,
    8.5
  );
  y += 4;
  y = addParagraph(doc, `ANNEXURE "C" — REMUNERATION (Effective ${doj})`, y, 9.5, true);
  y = drawPermCtcTable(doc, y, Number(offer.ctc_total || 0));
  addActivusFooter(doc);

  // Page 3: 2026 Holiday List
  doc.addPage();
  await addActivusHeader(doc, 'HOLIDAY LIST — 2026');
  y = 46;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Declaration of Holiday List Under Karnataka Shops and Commercial Establishment Act', 14, y);
  y += 8;

  doc.setFillColor(15, 110, 122);
  doc.rect(14, y, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('Month', 17, y + 4.8);
  doc.text('Date', 55, y + 4.8);
  doc.text('Day', 95, y + 4.8);
  doc.text('Holiday', 130, y + 4.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  HOLIDAYS_2026.forEach(([m, d, day, h]) => {
    doc.setTextColor(30, 41, 59);
    doc.text(m, 17, y + 4.8);
    doc.text(d, 55, y + 4.8);
    doc.text(day, 95, y + 4.8);
    doc.text(h, 130, y + 4.8);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 7, 196, y + 7);
    y += 7;
  });

  addActivusFooter(doc);
  doc.save(`${aptNumber.replace(/\//g, '_')}_Appointment_Letter.pdf`);
}