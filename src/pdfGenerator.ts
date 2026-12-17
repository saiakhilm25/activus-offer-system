import { jsPDF } from 'jspdf';

export interface OfferForPdf {
  offer_number: string;
  designation: string;
  department: string;
  location: string;
  ctc_total: number;
  original_joining_date: string;
  current_joining_date: string;
  validity_expires_at: string;
  candidates?: {
    full_name: string;
    personal_email: string;
    contact_number: string;
  };
}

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

async function addActivusHeader(doc: jsPDF, title: string) {
  doc.setFillColor(15, 110, 122); // Activus teal #0f6e7a
  doc.rect(0, 0, 210, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('Activus Industrial Design & Build Private Limited', 14, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('One Stop Solution is What We Do', 14, 20);

  const logo = await loadLogoDataUrl();
  if (logo) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(156, 4, 40, 20, 2, 2, 'F');
    doc.addImage(logo, 'JPEG', 158, 5, 36, 18);
  }

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 42);
}

function addActivusFooter(doc: jsPDF) {
  doc.setDrawColor(203, 213, 225);
  doc.line(14, 274, 196, 274);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'KH-Connect, 4th Floor, #3 Rahmania Towers, 100 Feet Road (15th Cross Road), near Dalmia Circle, J.P. Nagar 4th Phase, Bengaluru 560 078',
    14,
    281,
    { maxWidth: 182 }
  );
  doc.text('contact@activusdesignbuild.in  |  www.activusdesignbuild.in', 14, 289);
}

export async function downloadOfferPdf(offer: OfferForPdf) {
  const doc = new jsPDF();
  await addActivusHeader(doc, 'OFFER OF EMPLOYMENT');

  const name = offer.candidates?.full_name || 'Candidate';
  const email = offer.candidates?.personal_email || '-';
  const phone = offer.candidates?.contact_number || '-';
  const ctc = Number(offer.ctc_total);
  const basic = Math.round(ctc * 0.4);
  const hra = Math.round(ctc * 0.2);
  const pf = Math.round(basic * 0.12);
  const special = ctc - basic - hra - pf;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Offer Number: ${offer.offer_number}`, 14, 54);
  doc.text(`Issue Date: ${new Date().toLocaleDateString('en-IN')}`, 14, 61);
  doc.text(`Valid Until: ${new Date(offer.validity_expires_at).toLocaleDateString('en-IN')}`, 14, 68);

  doc.setFont('helvetica', 'bold');
  doc.text(`Dear ${name},`, 14, 82);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `We are pleased to offer you the position of ${offer.designation} in the ${offer.department} department at our ${offer.location} office. Your tentative joining date is ${offer.current_joining_date}.`,
    14,
    90,
    { maxWidth: 182 }
  );

  doc.setFont('helvetica', 'bold');
  doc.text('Candidate Details', 14, 112);
  doc.setFont('helvetica', 'normal');
  doc.text(`Email: ${email}   |   Contact: ${phone}`, 14, 119);

  doc.setFont('helvetica', 'bold');
  doc.text('Annual CTC Breakup (Sample Structure — Pending HR Final Template)', 14, 134);
  doc.setFont('helvetica', 'normal');
  const rows: [string, number][] = [
    ['Basic Salary (40%)', basic],
    ['House Rent Allowance (HRA - 20%)', hra],
    ['Employer PF Contribution (12% of Basic)', pf],
    ['Special Allowance', special],
  ];
  let y = 144;
  rows.forEach(([label, val]) => {
    doc.text(label, 16, y);
    doc.text(`INR ${val.toLocaleString('en-IN')}`, 150, y);
    y += 8;
  });
  doc.setFont('helvetica', 'bold');
  doc.line(14, y - 2, 196, y - 2);
  doc.text('Total Annual CTC', 16, y + 5);
  doc.text(`INR ${ctc.toLocaleString('en-IN')}`, 150, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.text('For Activus Industrial Design & Build Private Limited', 14, y + 32);
  doc.text('Authorized Signatory (HR / Management)', 14, y + 48);

  addActivusFooter(doc);
  doc.save(`${offer.offer_number.replace(/\//g, '_')}_Offer_Letter.pdf`);
}

export async function downloadAppointmentPdf(offer: OfferForPdf) {
  const doc = new jsPDF();
  await addActivusHeader(doc, 'APPOINTMENT LETTER');

  const name = offer.candidates?.full_name || 'Employee';
  const aptNumber = offer.offer_number.replace('OFF', 'APT');

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Appointment Number: ${aptNumber}`, 14, 54);
  doc.text(`Reference Offer: ${offer.offer_number}`, 14, 61);
  doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, 14, 68);

  doc.setFont('helvetica', 'bold');
  doc.text(`Dear ${name},`, 14, 82);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Further to your acceptance of our offer (${offer.offer_number}), we are pleased to formally appoint you as ${offer.designation} in the ${offer.department} department at ${offer.location}.`,
    14,
    90,
    { maxWidth: 182 }
  );
  doc.text(
    `Your confirmed date of joining is ${offer.current_joining_date}, and your Total Annual CTC is INR ${Number(offer.ctc_total).toLocaleString('en-IN')}.`,
    14,
    106,
    { maxWidth: 182 }
  );
  doc.text(
    'This appointment is subject to standard company policies, background verification, and confidentiality agreements.',
    14,
    120,
    { maxWidth: 182 }
  );

  doc.text('For Activus Industrial Design & Build Private Limited', 14, 152);
  doc.text('Authorized Signatory', 14, 168);

  addActivusFooter(doc);
  doc.save(`${aptNumber.replace(/\//g, '_')}_Appointment_Letter.pdf`);
}