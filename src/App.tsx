import { EnquiryForm } from "./features/enquiry/EnquiryForm";
import { useEnquiryForm } from "./features/enquiry/useEnquiryForm";
import { WhatsAppLink } from "./features/enquiry/WhatsAppLink";
import { About } from "./features/landing/About";
import { CallToAction } from "./features/landing/CallToAction";
import { Contact } from "./features/landing/Contact";
import { Faq } from "./features/landing/Faq";
import { Hero } from "./features/landing/Hero";
import { MovingProcess } from "./features/landing/MovingProcess";
import { ServiceAreas } from "./features/landing/ServiceAreas";
import { Services } from "./features/landing/Services";
import { SiteFooter } from "./features/landing/SiteFooter";
import { SiteHeader } from "./features/landing/SiteHeader";
import { TrustBar } from "./features/landing/TrustBar";
import { useLanguage } from "./features/language/useLanguage";

export function App() {
  const { lang, t, toggleLanguage } = useLanguage();
  const { handleSubmit, isSubmitting, toast } = useEnquiryForm(lang, t);

  return (
    <div className="spm">
      <a className="skip-link" href="#main-content">
        {t("Skip to main content", "ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ")}
      </a>
      <SiteHeader t={t} lang={lang} toggleLanguage={toggleLanguage} />
      <main id="main-content">
        <Hero t={t}>
          <EnquiryForm t={t} handleSubmit={handleSubmit} isSubmitting={isSubmitting} />
        </Hero>
        <TrustBar t={t} />
        <Services t={t} />
        <About t={t} />
        <MovingProcess t={t} />
        <ServiceAreas t={t} />
        <Contact t={t} />
        <Faq t={t} />
        <CallToAction t={t} />
      </main>
      <SiteFooter t={t} />
      <WhatsAppLink />
      <div className={toast ? "toast show" : "toast"} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
