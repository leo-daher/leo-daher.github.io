import { assetUrl, routeHref, usePortfolio } from "../context.jsx";
import { EXPERIENCES } from "../data/experiences.js";
import "./clients.css";

const direct = [
  ["MAG Seguros", "mag-official.svg"],
  ["Human Robotics", "human_robotics.png", "outline"],
  ["Visagio", "visagio.svg", "visagio"],
  ["Radix", "radix.png"],
  ["Conkord", "conkord-official.svg"],
];
const indirect = [
  ["Van Cranenbroek", "van-cranenbroek-full.svg"],
  ["Lyzer", "lyzer-official.svg", "outline"],
  ["CTT", "ctt-official.svg"],
  ["EY", "ey-official.svg", "outline"],
  ["Iberdrola", "iberdrola-official.svg"],
  ["Água Monchique", "agua-monchique-official.svg", "outline"],
  ["Fullsix", "fullsix-black.png", "mono fullsix"],
  ["Code 495", "code-495-symbol.svg", "code"],
  ["Ascendi", "ascendi-official.png", "outline"],
];
const other = [["Águas de Portugal", "adp-official.svg", "outline"]];

function clientPath(name, file) {
  const experience = EXPERIENCES.find((item) => item.logo === file);
  if (experience) return `/experiencias#${experience.id}`;
  return {
    "MAG Seguros": "/apps/mag-venda-digital",
    "Van Cranenbroek": "/apps/van-cranenbroek",
  }[name];
}

const logos = [...indirect, ...direct, ...other].map(
  ([name, file, style = ""]) => ({
    name,
    file,
    style,
    path: clientPath(name, file),
  }),
);

export function ClientLogoStrip() {
  const { t, locale } = usePortfolio();
  const label =
    locale === "pt" ? "Clientes e experiências" : "Clients and experience";

  return (
    <section
      id="clients"
      className="section-frame client-strip"
      aria-label={label}
    >
      <div
        className="client-strip-viewport"
        tabIndex={0}
        role="group"
        aria-label={locale === "pt" ? "Logotipos" : "Logos"}
      >
        <div className="client-strip-track">
          {[false, true].map((duplicate) => (
            <ul
              className="client-strip-logos"
              key={String(duplicate)}
              aria-hidden={duplicate || undefined}
              role="list"
            >
              {logos.map(({ name, file, style, path }) => {
                const Tile = path ? "a" : "div";
                return (
                  <li key={file}>
                    <Tile
                      className={`client-tile ${style}`}
                      href={path ? routeHref(path, locale) : undefined}
                      aria-label={
                        path
                          ? `${t("viewClientExperience")}: ${name}`
                          : undefined
                      }
                      tabIndex={duplicate && path ? -1 : undefined}
                    >
                      <img
                        src={assetUrl("/assets/client_logos/" + file)}
                        alt={name}
                      />
                      {style === "code" && (
                        <span aria-hidden="true">{name}</span>
                      )}
                    </Tile>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
