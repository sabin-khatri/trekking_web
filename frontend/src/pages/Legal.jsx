import { Link, useLocation } from 'react-router-dom';
import SEO from '../components/common/SEO';
import { COMPANY } from '../config/company';

const pages = {
  '/privacy': {
    title: 'Privacy Policy',
    intro: 'This policy explains how Apex Himalaya Treks handles information you share when you use our website or contact our team.',
    sections: [
      ['Information we collect', 'We may receive your name, email address, phone number, country, trek and travel preferences, messages, account details, and information needed to manage a booking. Payment details are handled by the payment provider you choose; we receive payment status and transaction references.'],
      ['How we use it', 'We use this information to answer inquiries, prepare and manage trek requests, provide booking and account services, send necessary service messages, and protect the website from misuse. We use analytics and security tools where configured.'],
      ['Sharing and storage', 'We share relevant information with service providers that help operate the website, deliver email, process payments, or provide security and hosting. We do not publish your private contact or booking details. Information may be stored or processed outside Nepal by those providers.'],
      ['Your choices', 'You can contact us to ask about or request correction of personal information associated with you. Some records may need to be retained to administer a booking or meet applicable legal and accounting requirements.'],
      ['Contact', `For privacy questions, contact ${COMPANY.email} or write to ${COMPANY.name}, ${COMPANY.address}.`],
    ],
  },
  '/terms': {
    title: 'Terms of Service',
    intro: 'These terms apply when you use the Apex Himalaya Treks website and request trekking or related services.',
    sections: [
      ['Booking requests', 'Submitting a booking form is a request, not a confirmed reservation. Our team must review availability and confirm the trip in writing. A booking becomes confirmed only as stated in the written confirmation and after any stated payment requirements are met.'],
      ['Prices and payments', 'The website may show estimates. The written quote or confirmation states the applicable price, inclusions, payment schedule, and payment methods. Payments are processed through the provider selected for the transaction.'],
      ['Trek conditions and itinerary', 'Trekking involves physical activity, changing weather, altitude, and remote conditions. Routes and schedules may need to change for safety, weather, permits, transport, or other operational conditions. Follow guide instructions and provide accurate information relevant to your ability and safety.'],
      ['Website use', 'Use the website lawfully and provide accurate information in forms. Website content is informational and may change; trip specific written confirmations govern the arrangements for a confirmed booking.'],
      ['Contact', `Questions about a trip or these terms can be sent to ${COMPANY.email} or ${COMPANY.name}, ${COMPANY.address}.`],
    ],
  },
  '/cancellation-policy': {
    title: 'Booking & cancellation policy',
    intro: 'Trek arrangements can have different supplier, permit, transport, and seasonal costs. The written quote and booking confirmation for your trip set the applicable payment and cancellation terms.',
    sections: [
      ['Before you pay', 'A booking request is not confirmed until our team confirms availability in writing. Review the trip dates, inclusions, payment schedule, and cancellation terms in that written confirmation before paying. Ask us to clarify anything that is unclear.'],
      ['Cancel or change a booking', `Send cancellation or change requests in writing to ${COMPANY.email}, including your booking reference, name, and requested change. The request takes effect when our team confirms receipt and explains the options and any applicable charges or refund. Please contact us as early as possible.`],
      ['Refunds', 'Any refund depends on the terms stated in your trip confirmation and amounts already committed to third parties. Provider processing times may also apply. eSewa and Khalti refunds are handled manually by our team; a recorded refund request does not mean a provider refund has already been processed.'],
      ['Changes for safety or operations', 'Weather, trail conditions, permits, transport, or other safety and operational needs can require itinerary changes. Our team will communicate the available arrangements and any applicable terms for your trip.'],
      ['Contact', `For help, contact ${COMPANY.email} or ${COMPANY.name}, ${COMPANY.address}, Belbari, Morang, Nepal.`],
    ],
  },
};

export default function Legal() {
  const { pathname } = useLocation();
  const page = pages[pathname] || pages['/terms'];
  return (
    <main className="mx-auto w-full max-w-4xl px-5 pb-20 pt-32 sm:px-8">
      <SEO title={`${page.title} | ${COMPANY.name}`} description={page.intro} />
      <p className="text-xs font-bold uppercase tracking-[.2em] text-emerald-800">{COMPANY.name} · Belbari, Morang, Nepal</p>
      <h1 className="mt-3 font-display text-4xl font-semibold text-slate-900 sm:text-5xl">{page.title}</h1>
      <p className="mt-5 text-lg leading-8 text-slate-600">{page.intro}</p>
      <div className="mt-10 space-y-8">
        {page.sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="font-display text-2xl font-semibold text-slate-900">{heading}</h2>
            <p className="mt-2 leading-7 text-slate-700">{body}</p>
          </section>
        ))}
      </div>
      <p className="mt-12 border-t border-slate-200 pt-6 text-sm text-slate-600">Need help with a booking? <Link to="/contact" className="font-semibold text-emerald-900 underline">Contact our team</Link>.</p>
    </main>
  );
}
