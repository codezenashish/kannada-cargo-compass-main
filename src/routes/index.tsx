import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";

import aboutPacking from "@/assets/img/about-packing.webp";
import logoMark from "@/assets/img/spm-logo-mark.webp";
import logoFull from "@/assets/img/spm-logo-full.webp";
import heroDesktop from "@/assets/img/hero-desktop.webp";
import heroMobile from "@/assets/img/hero-mobile.webp";
import svcHousehold from "@/assets/img/service-household.webp";
import svcOffice from "@/assets/img/service-office.webp";
import svcLocal from "@/assets/img/service-local.webp";
import svcIntercity from "@/assets/img/service-intercity.webp";
import svcPacking from "@/assets/img/service-packing.webp";
import svcFurniture from "@/assets/img/service-furniture.webp";
import processPacking from "@/assets/img/process-packing-floor.webp";
import areasWarehouse from "@/assets/img/areas-warehouse.webp";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Clock3,
  Globe,
  Headset,
  MapPin,
  Menu,
  Navigation,
  Phone,
  Send,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { GoogleMapEmbed } from "@/components/GoogleMapEmbed";
import { saveEnquiry } from "@/lib/enquiries.functions";
import { MAP_DIRECTIONS_URL, MAP_EMBED_URL, OFFICE_LOCATION } from "@/lib/location";
import { buildEnquiryMessage, isValidIndianMobile, whatsappUrl, type Lang } from "@/lib/enquiry";

const TITLE = "Shrinidhi Packers & Movers | Packers and Movers in Hubballi";
const DESCRIPTION =
  "Shrinidhi Packers & Movers, Hubballi: household shifting, office relocation, packing and moving services all over India. Call or WhatsApp for a free moving quote.";
const BUSINESS_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "MovingCompany",
  name: "Shrinidhi Packers & Movers",
  telephone: ["+919900373149", "+919113561262"],
  email: "shrinidhipackersmovers@gmail.com",
  address: {
    "@type": "PostalAddress",
    streetAddress: "1st Floor, Shri Sai Sindgi, Sona Bazar Complex, Sheelavantar Oni",
    addressLocality: "Hubballi",
    postalCode: "580020",
    addressRegion: "Karnataka",
    addressCountry: "IN",
  },
  areaServed: { "@type": "Country", name: "India" },
  geo: {
    "@type": "GeoCoordinates",
    latitude: OFFICE_LOCATION.lat,
    longitude: OFFICE_LOCATION.lng,
  },
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        content:
          "Packers and Movers in Hubli, Packers and Movers in Hubballi, Packers and Movers in Dharwad, House Shifting Hubballi, Office Relocation Hubli",
      },
      { name: "theme-color", content: "#102d68" },
      { property: "og:title", content: "Shrinidhi Packers & Movers | Hubballi" },
      {
        property: "og:description",
        content:
          "Moving made easy, with care. Household and office relocation from Hubballi to anywhere in India.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(BUSINESS_JSON_LD) }],
  }),
  component: Index,
});

const FAQS: ReadonlyArray<readonly [string, string, string, string]> = [
  [
    "Do you provide services outside Hubballi?",
    "ಹುಬ್ಬಳ್ಳಿಯ ಹೊರಗೂ ಸೇವೆ ನೀಡುತ್ತೀರಾ?",
    "Yes. Shrinidhi Packers & Movers is based in Hubballi and provides packing and moving services all over India. Share your pickup and delivery locations to get started.",
    "ಹೌದು. ಶ್ರೀನಿಧಿ ಪ್ಯಾಕರ್ಸ್ & ಮೂವರ್ಸ್ ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ನೆಲೆಸಿದ್ದು, ಭಾರತದಾದ್ಯಂತ ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸ್ಥಳಾಂತರ ಸೇವೆ ನೀಡುತ್ತದೆ. ಪ್ರಾರಂಭಿಸಲು ನಿಮ್ಮ ಪಿಕಪ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಳಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.",
  ],
  [
    "Can I enquire about household shifting?",
    "ಮನೆ ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ವಿಚಾರಿಸಬಹುದೇ?",
    "Yes. Share your moving locations, date and household details through the enquiry form or WhatsApp.",
    "ಹೌದು. ವಿಚಾರಣೆ ಫಾರ್ಮ್ ಅಥವಾ ವಾಟ್ಸಾಪ್ ಮೂಲಕ ನಿಮ್ಮ ಸ್ಥಳಗಳು, ದಿನಾಂಕ ಮತ್ತು ಮನೆಯ ವಸ್ತುಗಳ ವಿವರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.",
  ],
  [
    "How can I get a moving quotation?",
    "ಸ್ಥಳಾಂತರದ ದರದ ಅಂದಾಜು ಹೇಗೆ ಪಡೆಯಬಹುದು?",
    "Submit the form with your name, mobile number, moving-from and moving-to locations. The team can contact you to discuss the details.",
    "ನಿಮ್ಮ ಹೆಸರು, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಎಲ್ಲಿಂದ ಮತ್ತು ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ ಎಂಬ ವಿವರಗಳೊಂದಿಗೆ ಫಾರ್ಮ್ ಸಲ್ಲಿಸಿ. ವಿವರಗಳಿಗಾಗಿ ತಂಡ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಬಹುದು.",
  ],
  [
    "Can I contact the business through WhatsApp?",
    "ವಾಟ್ಸಾಪ್ ಮೂಲಕ ಸಂಪರ್ಕಿಸಬಹುದೇ?",
    "Yes. Use the WhatsApp buttons on this website to start a conversation with the business.",
    "ಹೌದು. ವ್ಯವಹಾರದೊಂದಿಗೆ ಸಂಭಾಷಣೆ ಆರಂಭಿಸಲು ಈ ವೆಬ್‌ಸೈಟ್‌ನ ವಾಟ್ಸಾಪ್ ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ.",
  ],
  [
    "How early should I contact you before moving?",
    "ಸ್ಥಳಾಂತರಕ್ಕೂ ಎಷ್ಟು ಮುಂಚಿತವಾಗಿ ಸಂಪರ್ಕಿಸಬೇಕು?",
    "Contact the team as soon as your moving date and locations are known so availability can be discussed.",
    "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ದಿನಾಂಕ ಮತ್ತು ಸ್ಥಳಗಳು ತಿಳಿದ ತಕ್ಷಣ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ; ಲಭ್ಯತೆಯ ಬಗ್ಗೆ ಚರ್ಚಿಸಬಹುದು.",
  ],
];

const SERVICES = [
  {
    img: svcHousehold,
    pos: "50% 30%",
    alt: "Two movers carrying a plastic-wrapped sofa through a front door",
    title: ["Household Shifting", "ಮನೆ ಸ್ಥಳಾಂತರ"],
    text: [
      "Moving assistance for household belongings, furniture and everyday essentials.",
      "ಮನೆಯ ವಸ್ತುಗಳು, ಪೀಠೋಪಕರಣಗಳು ಮತ್ತು ದಿನನಿತ್ಯದ ಅಗತ್ಯ ವಸ್ತುಗಳ ಸ್ಥಳಾಂತರ ಸಹಾಯ.",
    ],
  },
  {
    img: svcOffice,
    pos: "50% 52%",
    alt: "Movers carrying boxes out of an office while a coordinator checks the move list",
    title: ["Office Relocation", "ಕಚೇರಿ ಸ್ಥಳಾಂತರ"],
    text: [
      "Relocation for office furniture, workstations and business equipment.",
      "ಕಚೇರಿ ಪೀಠೋಪಕರಣಗಳು, ವರ್ಕ್‌ಸ್ಟೇಷನ್‌ಗಳು ಮತ್ತು ವ್ಯಾಪಾರ ಉಪಕರಣಗಳ ಸ್ಥಳಾಂತರ.",
    ],
  },
  {
    img: svcLocal,
    pos: "50% 50%",
    alt: "Box truck with a loading ramp, packed with wrapped furniture and cartons",
    title: ["Local Shifting", "ಸ್ಥಳೀಯ ಸ್ಥಳಾಂತರ"],
    text: [
      "Moving between locations within Hubballi, Dharwad and nearby areas.",
      "ಹುಬ್ಬಳ್ಳಿ, ಧಾರವಾಡ ಮತ್ತು ಸುತ್ತಮುತ್ತಲಿನ ಪ್ರದೇಶಗಳೊಳಗಿನ ಸ್ಥಳಾಂತರ.",
    ],
  },
  {
    img: svcIntercity,
    pos: "50% 46%",
    alt: "Mover loading a truck with boxes and wrapped furniture for a long-distance move",
    title: ["Intercity Relocation", "ನಗರಾಂತರ ಸ್ಥಳಾಂತರ"],
    text: [
      "Relocation between cities and states, anywhere in India.",
      "ಭಾರತದ ಯಾವುದೇ ನಗರ ಅಥವಾ ರಾಜ್ಯಗಳ ನಡುವೆ ಸ್ಥಳಾಂತರ.",
    ],
  },
  {
    img: svcPacking,
    pos: "50% 38%",
    alt: "Packer taping a carton beside wrapped glassware, packing paper and labels",
    title: ["Packing & Unpacking", "ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಅನ್‌ಪ್ಯಾಕಿಂಗ್"],
    text: [
      "Packing assistance for furniture, appliances, fragile goods and household items.",
      "ಪೀಠೋಪಕರಣಗಳು, ಉಪಕರಣಗಳು, ಒಡೆಯಬಹುದಾದ ವಸ್ತುಗಳು ಮತ್ತು ಗೃಹೋಪಯೋಗಿ ವಸ್ತುಗಳಿಗೆ ಪ್ಯಾಕಿಂಗ್ ಸಹಾಯ.",
    ],
  },
  {
    img: svcFurniture,
    pos: "50% 25%",
    alt: "Two movers in overalls carrying a sofa between packed boxes",
    title: ["Furniture & Appliance Moving", "ಪೀಠೋಪಕರಣ ಮತ್ತು ಉಪಕರಣಗಳ ಸಾಗಣೆ"],
    text: [
      "Moving for refrigerators, washing machines, furniture and bulky items.",
      "ಫ್ರಿಜ್, ವಾಷಿಂಗ್ ಮೆಷಿನ್, ಪೀಠೋಪಕರಣಗಳು ಮತ್ತು ದೊಡ್ಡ ವಸ್ತುಗಳ ಸಾಗಣೆ.",
    ],
  },
] as const;

const SERVICE_OPTIONS = [
  "Household shifting",
  "Office relocation",
  "Local shifting",
  "Intercity relocation",
  "Packing and unpacking",
  "Furniture / appliance moving",
  "Other",
] as const;

const CITIES = [
  "Hubballi",
  "Dharwad",
  "Belagavi",
  "Bengaluru",
  "Mumbai",
  "Pune",
  "Goa",
  "Hyderabad",
  "Chennai",
  "Delhi NCR",
  "Ahmedabad",
  "Kolkata",
] as const;

function Index() {
  const [lang, setLang] = useState<Lang>("en");
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaqs, setOpenFaqs] = useState<number[]>([]);
  const [toast, setToast] = useState("");
  const saveEnquiryFn = useServerFn(saveEnquiry);
  const saveMutation = useMutation({ mutationFn: saveEnquiryFn });
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const t = (en: string, kn: string) => (lang === "en" ? en : kn);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  };

  const toggleFaq = (i: number) =>
    setOpenFaqs((open) => (open.includes(i) ? open.filter((x) => x !== i) : [...open, i]));

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const d = new FormData(form);
    const field = (name: string) => String(d.get(name) ?? "");
    const phone = field("phone").replace(/\D/g, "");
    if (!isValidIndianMobile(phone)) {
      showToast(
        t(
          "Please enter a valid 10-digit Indian mobile number.",
          "ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.",
        ),
      );
      return;
    }
    const enquiry = {
      name: field("name"),
      phone,
      from: field("from"),
      to: field("to"),
      date: field("date"),
      service: field("service"),
    };
    // Save a copy, but never block WhatsApp on it: the popup must open in the click.
    saveMutation.mutate({ data: { ...enquiry, lang, trap: field("website") } });
    window.open(whatsappUrl(buildEnquiryMessage(lang, enquiry)), "_blank", "noopener");
    showToast(
      t(
        "WhatsApp enquiry prepared. Please press Send in WhatsApp.",
        "ವಾಟ್ಸಾಪ್ ವಿಚಾರಣೆ ಸಿದ್ಧವಾಗಿದೆ. ದಯವಿಟ್ಟು ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ Send ಒತ್ತಿರಿ.",
      ),
    );
  };

  return (
    <div className="spm">
      <header className="site-header">
        <div className="container nav-pill">
          <a className="brand" href="#home" aria-label="Shrinidhi Packers and Movers home">
            <img
              src={logoMark}
              width={104}
              height={52}
              alt="SPM Shrinidhi Packers and Movers logo"
            />
            <span className="brand-name">
              SHRINIDHI
              <br />
              PACKERS & MOVERS<small>HUBBALLI · KARNATAKA</small>
            </span>
          </a>
          <nav
            className={menuOpen ? "navlinks show" : "navlinks"}
            id="navlinks"
            onClick={() => setMenuOpen(false)}
          >
            <a href="#home">{t("Home", "ಮುಖಪುಟ")}</a>
            <a href="#services">{t("Services", "ಸೇವೆಗಳು")}</a>
            <a href="#about">{t("Why Us", "ನಮ್ಮನ್ನು ಏಕೆ ಆಯ್ಕೆ ಮಾಡಬೇಕು")}</a>
            <a href="#contact">{t("Contact", "ಸಂಪರ್ಕಿಸಿ")}</a>
          </nav>
          <div className="nav-actions">
            <button
              className="lang"
              type="button"
              onClick={() => setLang(lang === "en" ? "kn" : "en")}
            >
              {lang === "en" ? "ಕನ್ನಡ" : "English"}
              <Globe size={18} aria-hidden="true" />
            </button>
            <button
              className="menu-btn"
              type="button"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Menu size={22} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero-v2" id="home">
          <div className="container hero-inner">
            <div className="hero-text">
              <h1>
                {t("Moving Made Easy.", "ಸ್ಥಳಾಂತರ ಸುಲಭ.")}
                <span>{t("With Care.", "ಕಾಳಜಿಯೊಂದಿಗೆ.")}</span>
              </h1>
              <svg className="hero-swoosh" viewBox="0 0 300 30" aria-hidden="true">
                <path d="M4 26 C 80 4, 190 0, 296 14 C 200 8, 100 12, 4 26 Z" />
              </svg>
              <p className="hero-sub">
                {t(
                  "Packers and movers based in Hubballi, serving homes and offices all over India.",
                  "ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿರುವ ಪ್ಯಾಕರ್ಸ್ ಮತ್ತು ಮೂವರ್ಸ್ — ಭಾರತದಾದ್ಯಂತ ಮನೆ ಮತ್ತು ಕಚೇರಿ ಸ್ಥಳಾಂತರ ಸೇವೆ.",
                )}
              </p>
              <ul className="hero-features">
                <li>
                  <ShieldCheck aria-hidden="true" />
                  {t("Safe & Secure Relocation", "ಸುರಕ್ಷಿತ ಸ್ಥಳಾಂತರ")}
                </li>
                <li>
                  <Clock3 aria-hidden="true" />
                  {t("On-Time Delivery", "ಸಮಯಕ್ಕೆ ಸರಿಯಾದ ವಿತರಣೆ")}
                </li>
                <li>
                  <Users aria-hidden="true" />
                  {t("Professional Team", "ವೃತ್ತಿಪರ ತಂಡ")}
                </li>
              </ul>
            </div>
            <picture className="hero-pic">
              <source media="(max-width: 1080px)" srcSet={heroMobile} width={602} height={574} />
              <img
                className="hero-bg"
                src={heroDesktop}
                width={3200}
                height={941}
                fetchPriority="high"
                alt="Shrinidhi Packers & Movers truck parked outside a modern home"
              />
            </picture>
            <div className="touch-card" id="quote">
              <div className="touch-head">
                <span className="touch-icon">
                  <Headset aria-hidden="true" />
                </span>
                <div>
                  <h2>{t("Get in Touch", "ಸಂಪರ್ಕದಲ್ಲಿರಿ")}</h2>
                  <p>
                    {t(
                      "We're here to help you move better.",
                      "ನಿಮ್ಮ ಸ್ಥಳಾಂತರವನ್ನು ಸುಲಭಗೊಳಿಸಲು ನಾವಿದ್ದೇವೆ.",
                    )}
                  </p>
                </div>
              </div>
              <form className="touch-form" id="quoteForm" onSubmit={handleSubmit}>
                <label className="input-row">
                  <User aria-hidden="true" />
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    aria-label={t("Full Name", "ಪೂರ್ಣ ಹೆಸರು")}
                    placeholder={t("Full Name", "ಪೂರ್ಣ ಹೆಸರು")}
                  />
                </label>
                <label className="input-row">
                  <Phone aria-hidden="true" />
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    pattern="[6-9][0-9]{9}"
                    maxLength={10}
                    required
                    autoComplete="tel-national"
                    aria-label={t("10-digit Mobile Number", "10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ")}
                    placeholder={t("10-digit Mobile Number", "10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ")}
                  />
                </label>
                <label className="input-row">
                  <MapPin aria-hidden="true" />
                  <input
                    name="from"
                    required
                    aria-label={t("Moving From", "ಎಲ್ಲಿಂದ ಸ್ಥಳಾಂತರ")}
                    placeholder={t("Moving From", "ಎಲ್ಲಿಂದ ಸ್ಥಳಾಂತರ")}
                  />
                </label>
                <label className="input-row">
                  <MapPin aria-hidden="true" />
                  <input
                    name="to"
                    required
                    aria-label={t("Moving To", "ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ")}
                    placeholder={t("Moving To", "ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ")}
                  />
                </label>
                <label className="input-row">
                  <CalendarDays aria-hidden="true" />
                  <span className="row-hint">{t("Moving Date", "ಸ್ಥಳಾಂತರ ದಿನಾಂಕ")}</span>
                  <input name="date" type="date" aria-label={t("Moving Date", "ಸ್ಥಳಾಂತರ ದಿನಾಂಕ")} />
                </label>
                <label className="input-row">
                  <ClipboardList aria-hidden="true" />
                  <select
                    name="service"
                    required
                    defaultValue=""
                    aria-label={t("Service Required", "ಬೇಕಾದ ಸೇವೆ")}
                  >
                    <option value="" disabled>
                      {t("Service Required", "ಬೇಕಾದ ಸೇವೆ")}
                    </option>
                    {SERVICE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
                <input
                  className="trap-field"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                />
                <button
                  className="btn btn-primary touch-submit"
                  type="submit"
                  disabled={saveMutation.isPending}
                >
                  <Send size={20} aria-hidden="true" />
                  {t("Send Enquiry", "ವಿಚಾರಣೆ ಕಳುಹಿಸಿ")}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
          <svg
            className="hero-wave"
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path className="wave-orange" d="M0 8 C 170 30 330 100 500 160 L 0 160 Z" />
            <path className="wave-navy" d="M0 36 C 150 54 300 112 430 160 L 0 160 Z" />
            <path
              className="wave-white"
              d="M0 112 C 220 84 420 150 640 152 C 920 156 1220 146 1440 104 L 1440 160 L 0 160 Z"
            />
          </svg>
        </section>
        <div className="trustbar">
          <div className="container trustgrid">
            <div className="trustitem">
              <div className="trusticon">⌂</div>
              <div>
                <b>{t("Household Moving", "ಮನೆ ಸ್ಥಳಾಂತರ")}</b>
                <small>{t("Home shifting enquiries", "ಮನೆ ಸ್ಥಳಾಂತರ ವಿಚಾರಣೆಗಳು")}</small>
              </div>
            </div>
            <div className="trustitem">
              <div className="trusticon">▦</div>
              <div>
                <b>{t("Office Relocation", "ಕಚೇರಿ ಸ್ಥಳಾಂತರ")}</b>
                <small>{t("Business moving enquiries", "ವ್ಯಾಪಾರ ಸ್ಥಳಾಂತರ ವಿಚಾರಣೆಗಳು")}</small>
              </div>
            </div>
            <div className="trustitem">
              <div className="trusticon">♧</div>
              <div>
                <b>{t("Packing Assistance", "ಪ್ಯಾಕಿಂಗ್ ಸಹಾಯ")}</b>
                <small>
                  {t("Goods and appliance packing", "ವಸ್ತುಗಳು ಮತ್ತು ಉಪಕರಣಗಳ ಪ್ಯಾಕಿಂಗ್")}
                </small>
              </div>
            </div>
            <div className="trustitem">
              <div className="trusticon">☎</div>
              <div>
                <b>{t("Direct Contact", "ನೇರ ಸಂಪರ್ಕ")}</b>
                <small>{t("Call or WhatsApp the team", "ತಂಡಕ್ಕೆ ಕರೆ ಅಥವಾ ವಾಟ್ಸಾಪ್ ಮಾಡಿ")}</small>
              </div>
            </div>
          </div>
        </div>
        <section className="services" id="services">
          <div className="container">
            <div className="section-head">
              <div className="kicker">{t("WHAT WE CAN HELP WITH", "ನಾವು ನೀಡಬಹುದಾದ ಸೇವೆಗಳು")}</div>
              <h2>
                {t(
                  "Moving Services for Your Next Chapter",
                  "ನಿಮ್ಮ ಮುಂದಿನ ಪ್ರಯಾಣಕ್ಕೆ ಸ್ಥಳಾಂತರ ಸೇವೆಗಳು",
                )}
              </h2>
              <p>
                {t(
                  "Tell us what you need to move. We’ll discuss the right support for your requirements.",
                  "ನೀವು ಸ್ಥಳಾಂತರಿಸಬೇಕಾದ ವಸ್ತುಗಳ ಬಗ್ಗೆ ತಿಳಿಸಿ. ನಿಮ್ಮ ಅಗತ್ಯಕ್ಕೆ ತಕ್ಕ ಸಹಾಯದ ಬಗ್ಗೆ ಚರ್ಚಿಸುತ್ತೇವೆ.",
                )}
              </p>
            </div>
            <div className="cards">
              {SERVICES.map((svc) => (
                <article className="service-card" key={svc.title[0]}>
                  <img
                    src={svc.img}
                    width={736}
                    height={589}
                    loading="lazy"
                    alt={svc.alt}
                    style={{ objectPosition: svc.pos }}
                  />
                  <div className="service-body">
                    <h3>{t(svc.title[0], svc.title[1])}</h3>
                    <p>{t(svc.text[0], svc.text[1])}</p>
                    <a className="text-link" href="#quote">
                      {t("ENQUIRE NOW →", "ಈಗ ವಿಚಾರಿಸಿ →")}
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="about">
          <div className="container why-grid">
            <div className="photo-stack">
              <img
                src={aboutPacking}
                width={736}
                height={981}
                loading="lazy"
                alt="Mover and customer packing glassware and dishes into a carton with bubble wrap"
                style={{ objectPosition: "50% 35%" }}
              />
            </div>
            <div className="why-copy">
              <div className="kicker">
                {t("A LOCAL TEAM TO TALK TO", "ನಿಮ್ಮೊಂದಿಗೆ ಮಾತನಾಡಲು ಸ್ಥಳೀಯ ತಂಡ")}
              </div>
              <h2>
                {t(
                  "Your Move Deserves Care, Planning and Clear Communication.",
                  "ನಿಮ್ಮ ಸ್ಥಳಾಂತರಕ್ಕೆ ಕಾಳಜಿ, ಯೋಜನೆ ಮತ್ತು ಸ್ಪಷ್ಟ ಸಂವಹನ ಅಗತ್ಯ.",
                )}
              </h2>
              <p>
                {t(
                  "Every move has different requirements. Share your locations, moving date and the items involved so the Shrinidhi team can understand your needs and discuss the next steps.",
                  "ಪ್ರತಿಯೊಂದು ಸ್ಥಳಾಂತರಕ್ಕೂ ವಿಭಿನ್ನ ಅಗತ್ಯಗಳಿರುತ್ತವೆ. ನಿಮ್ಮ ಸ್ಥಳಗಳು, ಸ್ಥಳಾಂತರದ ದಿನಾಂಕ ಮತ್ತು ಸಾಗಿಸಬೇಕಾದ ವಸ್ತುಗಳ ವಿವರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ. ಶ್ರೀನಿಧಿ ತಂಡ ನಿಮ್ಮ ಅಗತ್ಯಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡು ಮುಂದಿನ ಹಂತಗಳನ್ನು ಚರ್ಚಿಸುತ್ತದೆ.",
                )}
              </p>
              <div className="benefits">
                <div className="benefit">
                  <span className="check">✓</span>
                  <div>
                    <b>{t("Local business contact", "ಸ್ಥಳೀಯ ವ್ಯಾಪಾರ ಸಂಪರ್ಕ")}</b>
                    <small>{t("Hubballi-based contact details", "ಹುಬ್ಬಳ್ಳಿ ಸಂಪರ್ಕ ವಿವರಗಳು")}</small>
                  </div>
                </div>
                <div className="benefit">
                  <span className="check">✓</span>
                  <div>
                    <b>{t("Direct communication", "ನೇರ ಸಂವಹನ")}</b>
                    <small>
                      {t("Phone and WhatsApp enquiries", "ಫೋನ್ ಮತ್ತು ವಾಟ್ಸಾಪ್ ವಿಚಾರಣೆಗಳು")}
                    </small>
                  </div>
                </div>
                <div className="benefit">
                  <span className="check">✓</span>
                  <div>
                    <b>{t("Multiple moving needs", "ವಿವಿಧ ಸ್ಥಳಾಂತರ ಅಗತ್ಯಗಳು")}</b>
                    <small>{t("Home and office enquiries", "ಮನೆ ಮತ್ತು ಕಚೇರಿ ವಿಚಾರಣೆಗಳು")}</small>
                  </div>
                </div>
                <div className="benefit">
                  <span className="check">✓</span>
                  <div>
                    <b>{t("Quotation discussion", "ದರದ ಬಗ್ಗೆ ಚರ್ಚೆ")}</b>
                    <small>
                      {t("Discuss requirements before booking", "ಬುಕಿಂಗ್ ಮೊದಲು ಅಗತ್ಯಗಳ ಚರ್ಚೆ")}
                    </small>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 25 }}>
                <a className="btn btn-primary" href="#quote">
                  {t("DISCUSS YOUR MOVE →", "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ಚರ್ಚಿಸಿ →")}
                </a>
              </div>
            </div>
          </div>
        </section>
        <section className="process">
          <div className="container">
            <div className="section-head">
              <div className="kicker">{t("SIMPLE ENQUIRY PROCESS", "ಸರಳ ವಿಚಾರಣೆ ಪ್ರಕ್ರಿಯೆ")}</div>
              <h2>
                {t("Four Steps to Get Your Move Started", "ನಿಮ್ಮ ಸ್ಥಳಾಂತರ ಆರಂಭಿಸಲು ನಾಲ್ಕು ಹಂತಗಳು")}
              </h2>
              <p>
                {t(
                  "A clear starting point for discussing your relocation.",
                  "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ಚರ್ಚಿಸಲು ಸ್ಪಷ್ಟ ಆರಂಭಿಕ ಹಂತಗಳು.",
                )}
              </p>
            </div>
            <div className="section-banner">
              <img
                src={processPacking}
                width={736}
                height={552}
                loading="lazy"
                alt="Team members packing and labelling cartons at a packing table in a busy warehouse"
              />
            </div>
            <div className="steps">
              <div className="step">
                <div className="step-no">01</div>
                <h3>{t("Share Your Requirements", "ನಿಮ್ಮ ಅಗತ್ಯಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ")}</h3>
                <p>
                  {t(
                    "Tell us your moving locations, date and service needs.",
                    "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಸ್ಥಳಗಳು, ದಿನಾಂಕ ಮತ್ತು ಸೇವೆಯ ಅಗತ್ಯಗಳನ್ನು ತಿಳಿಸಿ.",
                  )}
                </p>
              </div>
              <div className="step">
                <div className="step-no">02</div>
                <h3>{t("Discuss the Move", "ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ಚರ್ಚಿಸಿ")}</h3>
                <p>
                  {t(
                    "Our team can understand the items and details involved.",
                    "ನಮ್ಮ ತಂಡ ಸಾಗಿಸಬೇಕಾದ ವಸ್ತುಗಳು ಮತ್ತು ವಿವರಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತದೆ.",
                  )}
                </p>
              </div>
              <div className="step">
                <div className="step-no">03</div>
                <h3>{t("Receive a Quotation", "ದರದ ಅಂದಾಜು ಪಡೆಯಿರಿ")}</h3>
                <p>
                  {t(
                    "Review the quotation based on your actual requirements.",
                    "ನಿಮ್ಮ ನಿಜವಾದ ಅಗತ್ಯಗಳ ಆಧಾರದ ಮೇಲೆ ದರದ ಅಂದಾಜನ್ನು ಪರಿಶೀಲಿಸಿ.",
                  )}
                </p>
              </div>
              <div className="step">
                <div className="step-no">04</div>
                <h3>{t("Plan Your Relocation", "ಸ್ಥಳಾಂತರವನ್ನು ಯೋಜಿಸಿ")}</h3>
                <p>
                  {t(
                    "Confirm the details and coordinate the moving plan.",
                    "ವಿವರಗಳನ್ನು ದೃಢೀಕರಿಸಿ ಸ್ಥಳಾಂತರ ಯೋಜನೆಯನ್ನು ಸಂಯೋಜಿಸಿ.",
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>
        <section className="areas">
          <div className="container">
            <div className="section-head">
              <div className="kicker" style={{ color: "#ffb36f" }}>
                {t("ALL-INDIA RELOCATION", "ಭಾರತದಾದ್ಯಂತ ಸ್ಥಳಾಂತರ")}
              </div>
              <h2>
                {t(
                  "Based in Hubballi. Moving Customers All Over India.",
                  "ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ನೆಲೆ. ಭಾರತದಾದ್ಯಂತ ಸ್ಥಳಾಂತರ ಸೇವೆ.",
                )}
              </h2>
              <p>
                {t(
                  "Contact us to confirm service availability for your pickup and delivery locations.",
                  "ನಿಮ್ಮ ಪಿಕಪ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಳಗಳಿಗೆ ಸೇವೆಯ ಲಭ್ಯತೆಯನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಲು ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ.",
                )}
              </p>
            </div>
            <div className="section-banner section-banner-dark">
              <img
                src={areasWarehouse}
                width={736}
                height={552}
                loading="lazy"
                alt="Storage warehouse with racked cartons and a forklift moving a pallet"
              />
            </div>
            <div className="area-chips">
              {CITIES.map((c) => (
                <span className="chip" key={c}>
                  {c}
                </span>
              ))}
              <span className="chip chip-strong">{t("+ All over India", "+ ಭಾರತದಾದ್ಯಂತ")}</span>
            </div>
            <p className="area-note">
              {t(
                "City names are examples. We serve routes all over India — contact the team with your pickup and delivery locations.",
                "ನಗರಗಳ ಹೆಸರುಗಳು ಉದಾಹರಣೆಗಳು ಮಾತ್ರ. ನಾವು ಭಾರತದಾದ್ಯಂತ ಸೇವೆ ನೀಡುತ್ತೇವೆ — ನಿಮ್ಮ ಪಿಕಪ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಳಗಳೊಂದಿಗೆ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ.",
              )}
            </p>
          </div>
        </section>
        <section className="contact" id="contact">
          <div className="container">
            <div className="section-head">
              <div className="kicker">{t("FIND US IN HUBBALLI", "ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ನಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ")}</div>
              <h2>{t("Our Location & Contact Details", "ನಮ್ಮ ಸ್ಥಳ ಮತ್ತು ಸಂಪರ್ಕ ವಿವರಗಳು")}</h2>
              <p>
                {t(
                  "Call, email or visit the business address. You can also send your moving details through WhatsApp.",
                  "ಕರೆ ಮಾಡಿ, ಇಮೇಲ್ ಕಳುಹಿಸಿ ಅಥವಾ ವ್ಯವಹಾರದ ವಿಳಾಸಕ್ಕೆ ಭೇಟಿ ನೀಡಿ. ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ವಿವರಗಳನ್ನು ವಾಟ್ಸಾಪ್ ಮೂಲಕವೂ ಕಳುಹಿಸಬಹುದು.",
                )}
              </p>
            </div>
            <div className="contact-grid">
              <div className="contact-panel">
                <h3>Shrinidhi Packers & Movers</h3>
                <p>
                  {t(
                    "Your local contact for packing and moving enquiries.",
                    "ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸ್ಥಳಾಂತರ ವಿಚಾರಣೆಗಳಿಗೆ ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸಂಪರ್ಕ.",
                  )}
                </p>
                <div className="contact-detail">
                  <span className="ico">☎</span>
                  <div>
                    <b>{t("Call us", "ಕರೆ ಮಾಡಿ")}</b>
                    <small>
                      <a href="tel:+919900373149">+91 99003 73149</a>
                      <br />
                      <a href="tel:+919113561262">+91 91135 61262</a>
                    </small>
                  </div>
                </div>
                <div className="contact-detail">
                  <span className="ico">✉</span>
                  <div>
                    <b>Email</b>
                    <small>
                      <a href="mailto:shrinidhipackersmovers@gmail.com">
                        shrinidhipackersmovers@gmail.com
                      </a>
                    </small>
                  </div>
                </div>
                <div className="contact-detail">
                  <span className="ico">⌖</span>
                  <div>
                    <b>{t("Business address", "ವ್ಯವಹಾರದ ವಿಳಾಸ")}</b>
                    <small>
                      1st Floor, Shri Sai Sindgi, Sona Bazar Complex, Sheelavantar Oni, Hubballi –
                      580020.
                    </small>
                  </div>
                </div>
                <div className="contact-detail">
                  <span className="ico">▣</span>
                  <div>
                    <b>GSTIN</b>
                    <small>29BJAPK0429B1Z0</small>
                  </div>
                </div>
                <div style={{ marginTop: 25 }}>
                  <a
                    className="btn btn-primary"
                    href="https://wa.me/919900373149"
                    target="_blank"
                    rel="noopener"
                  >
                    ◉ <span>{t("CHAT ON WHATSAPP", "ವಾಟ್ಸಾಪ್ ಚಾಟ್ ಮಾಡಿ")}</span>
                  </a>
                  <a
                    className="btn btn-ghost"
                    href={MAP_DIRECTIONS_URL}
                    target="_blank"
                    rel="noopener"
                  >
                    <Navigation size={16} aria-hidden="true" />
                    {t("GET DIRECTIONS", "ದಾರಿ ತೋರಿಸಿ")}
                  </a>
                </div>
              </div>
              <GoogleMapEmbed
                title="Map showing Shrinidhi Packers and Movers business address in Hubballi"
                src={MAP_EMBED_URL}
                fallbackHref={MAP_DIRECTIONS_URL}
                fallbackLabel={t("Open in Google Maps", "ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ")}
              />
            </div>
          </div>
        </section>
        <section>
          <div className="container">
            <div className="section-head">
              <div className="kicker">{t("HELPFUL INFORMATION", "ಉಪಯುಕ್ತ ಮಾಹಿತಿ")}</div>
              <h2>{t("Frequently Asked Questions", "ಪದೇ ಪದೇ ಕೇಳಲಾಗುವ ಪ್ರಶ್ನೆಗಳು")}</h2>
              <p>
                {t(
                  "A few things customers commonly want to know before making an enquiry.",
                  "ವಿಚಾರಣೆ ಮಾಡುವ ಮೊದಲು ಗ್ರಾಹಕರು ಸಾಮಾನ್ಯವಾಗಿ ತಿಳಿದುಕೊಳ್ಳಲು ಬಯಸುವ ಕೆಲವು ವಿಷಯಗಳು.",
                )}
              </p>
            </div>
            <div className="faq-wrap">
              {FAQS.map(([qEn, qKn, aEn, aKn], i) => (
                <div className={openFaqs.includes(i) ? "faq open" : "faq"} key={qEn}>
                  <button
                    type="button"
                    aria-expanded={openFaqs.includes(i)}
                    onClick={() => toggleFaq(i)}
                  >
                    <span>{t(qEn, qKn)}</span>
                    <span>{openFaqs.includes(i) ? "−" : "+"}</span>
                  </button>
                  <div className="faq-answer">{t(aEn, aKn)}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
        <div className="cta-band">
          <div className="container cta-inner">
            <div>
              <h2>
                {t(
                  "Planning Your Next Move? Let's Make It Simple.",
                  "ನಿಮ್ಮ ಮುಂದಿನ ಸ್ಥಳಾಂತರದ ಯೋಜನೆಯಿದೆಯೇ? ಅದನ್ನು ಸುಲಭಗೊಳಿಸೋಣ.",
                )}
              </h2>
              <p>
                {t(
                  "Talk to Shrinidhi Packers & Movers about your relocation requirements.",
                  "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಅಗತ್ಯಗಳ ಬಗ್ಗೆ ಶ್ರೀನಿಧಿ ಪ್ಯಾಕರ್ಸ್ & ಮೂವರ್ಸ್ ಜೊತೆ ಮಾತನಾಡಿ.",
                )}
              </p>
            </div>
            <a className="btn" href="tel:+919900373149">
              ☎ <span>{t("CALL 9900373149", "ಕರೆ ಮಾಡಿ 9900373149")}</span>
            </a>
          </div>
        </div>
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <a className="footer-logo" href="#home" aria-label="Shrinidhi Packers and Movers home">
              <img
                src={logoFull}
                width={640}
                height={412}
                loading="lazy"
                alt="SPM Shrinidhi Packers & Movers, Transport"
              />
            </a>
            <strong>SHRINIDHI PACKERS & MOVERS</strong>
            <br />
            <span>
              {t(
                "Hubballi, Karnataka · Packing & moving services all over India",
                "ಹುಬ್ಬಳ್ಳಿ, ಕರ್ನಾಟಕ · ಭಾರತದಾದ್ಯಂತ ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸ್ಥಳಾಂತರ ಸೇವೆ",
              )}
            </span>
          </div>
          <div className="footer-links">
            <a href="#home">{t("Home", "ಮುಖಪುಟ")}</a>
            <a href="#services">{t("Services", "ಸೇವೆಗಳು")}</a>
            <a href="#contact">{t("Contact", "ಸಂಪರ್ಕಿಸಿ")}</a>
            <a href="mailto:shrinidhipackersmovers@gmail.com">Email</a>
          </div>
          <div>© {new Date().getFullYear()} Shrinidhi Packers & Movers</div>
        </div>
      </footer>
      <a
        className="float-wa"
        href="https://wa.me/919900373149?text=Hello%20Shrinidhi%20Packers%20%26%20Movers%2C%20I%20would%20like%20to%20enquire%20about%20moving%20services."
        target="_blank"
        rel="noopener"
        aria-label="Chat with Shrinidhi Packers and Movers on WhatsApp"
      >
        <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </a>
      <div className={toast ? "toast show" : "toast"} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
