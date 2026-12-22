import svcHousehold from "@/assets/img/service-household.webp";
import svcOffice from "@/assets/img/service-office.webp";
import svcLocal from "@/assets/img/service-local.webp";
import svcIntercity from "@/assets/img/service-intercity.webp";
import svcPacking from "@/assets/img/service-packing.webp";
import svcFurniture from "@/assets/img/service-furniture.webp";
import type { Translate } from "@/features/language/useLanguage";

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

export function Services({ t }: { t: Translate }) {
  return (
    <section className="services" id="services">
      <div className="container">
        <div className="section-head">
          <div className="kicker">{t("WHAT WE CAN HELP WITH", "ನಾವು ನೀಡಬಹುದಾದ ಸೇವೆಗಳು")}</div>
          <h2>{t("Moving Services for Your Next Chapter", "ನಿಮ್ಮ ಮುಂದಿನ ಪ್ರಯಾಣಕ್ಕೆ ಸ್ಥಳಾಂತರ ಸೇವೆಗಳು")}</h2>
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
  );
}
