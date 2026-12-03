import { useRef, useState } from "react";
import { assetUrl, usePortfolio } from "../context.jsx";
import { Icon } from "../components/Icon.jsx";
import { APP_STORIES } from "../data/app-stories.js";
import projects from "../data/project-highlights.generated.json";
import "./promosaico-project.css";

const project = projects.find((item) => item.id === "radar-ofertas");
const topicIcons = {
  scale: "system",
  cache: "search",
  queue: "filter",
  loading: "apps",
};
const ui = {
  pt: {
    logo: "Etiqueta de preço em mosaico",
    topics: "Explorar o Promosaico",
    window: "24 horas até",
    totalThrough: "Acumulado até",
    since: "Desde",
    zone: "horário de Brasília",
    writes: "escritas no banco",
    prices: "observações de preço",
    atLeast: "pelo menos",
    daily: "Atividade por dia",
    series: "Série exibida",
    writesButton: "Escritas",
    pricesButton: "Preços registrados",
    timing: "Tempo de resposta em três buscas na KaBuM!",
    cached: "Com cache",
    uncached: "Sem cache",
    querySample: "Amostra de 6 de novembro de 2026",
    flowQueue: ["Primeira cotação", "Preço mais antigo"],
    queueDestination: "Coletor da KaBuM!",
    queueLabel: "Duas prioridades, uma fila de coleta",
    loadingLabel: "Ordem de exibição na ficha",
    loadingSteps: ["Foto, título e link", "Ofertas das lojas"],
    loadingStages: ["Primeiro", "Conforme chegam"],
  },
  en: {
    logo: "Mosaic price tag",
    topics: "Explore Promosaico",
    window: "24 hours ending",
    totalThrough: "Cumulative through",
    since: "Since",
    zone: "Brasília time",
    writes: "database row writes",
    prices: "price observations",
    atLeast: "at least",
    daily: "Daily activity",
    series: "Displayed series",
    writesButton: "Row writes",
    pricesButton: "Price observations",
    timing: "Response time across three KaBuM! searches",
    cached: "Cached",
    uncached: "Uncached",
    querySample: "Sample from November 6, 2026",
    flowQueue: ["First price check", "Oldest price"],
    queueDestination: "KaBuM! collector",
    queueLabel: "Two priorities, one collection queue",
    loadingLabel: "How the product page appears",
    loadingSteps: ["Photo, title and link", "Store offers"],
    loadingStages: ["First", "As they arrive"],
  },
};

function MetricCount({ count, minimum, copy, number }) {
  return (
    <dd>
      {minimum && (
        <>
          <span className="promo-bound" aria-hidden="true">
            ≥
          </span>{" "}
          <span className="promo-sr-only">{copy.atLeast} </span>
        </>
      )}
      {number.format(count)}
    </dd>
  );
}

function DailyChart({ section, locale, copy, number }) {
  const [metric, setMetric] = useState("writes");
  const maximum = Math.max(...section.dailySeries.map((day) => day[metric]));
  const date = new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  });
  return (
    <figure className="promo-figure">
      <div className="promo-figure-head">
        <figcaption>{copy.daily}</figcaption>
        <div className="promo-segments" role="group" aria-label={copy.series}>
          {["writes", "prices"].map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={metric === key}
              onClick={() => setMetric(key)}
            >
              {copy[key + "Button"]}
            </button>
          ))}
        </div>
      </div>
      <ul className="promo-chart" aria-label={copy[metric + "Button"]}>
        {section.dailySeries.map((day) => (
          <li key={day.date} data-date={day.date} data-value={day[metric]}>
            <time dateTime={day.date}>
              {date.format(new Date(day.date + "T12:00:00Z"))}
            </time>
            <span className="promo-track" aria-hidden="true">
              <span style={{ width: (100 * day[metric]) / maximum + "%" }} />
            </span>
            <span className="promo-chart-value">
              {number.format(day[metric])}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function CacheChart({ timings, copy, number }) {
  return (
    <figure className="promo-figure">
      <figcaption>{copy.timing}</figcaption>
      <p className="promo-figure-note">{copy.querySample}</p>
      <ul className="promo-chart promo-timings">
        {["uncached", "cached"].map((key) => {
          const { minMs, maxMs } = timings[key];
          const percent = (ms) => (100 * ms) / timings.uncached.maxMs + "%";
          return (
            <li key={key}>
              <span>{copy[key]}</span>
              <span className="promo-track" aria-hidden="true">
                <span
                  style={{
                    marginInlineStart: percent(minMs),
                    width: percent(maxMs - minMs),
                  }}
                />
              </span>
              <span className="promo-chart-value">
                {number.format(minMs)}–{number.format(maxMs)} ms
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

function ProcessDiagram({ topic, copy }) {
  if (topic === "queue")
    return (
      <figure className="promo-figure">
        <figcaption>{copy.queueLabel}</figcaption>
        <div className="promo-queue">
          <div>
            {copy.flowQueue.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <span className="promo-junction" aria-hidden="true" />
          <strong>{copy.queueDestination}</strong>
        </div>
      </figure>
    );
  return (
    <figure className="promo-figure">
      <figcaption>{copy.loadingLabel}</figcaption>
      <ol className="promo-order">
        {copy.loadingSteps.map((label, i) => (
          <li key={label}>
            <small>{copy.loadingStages[i]}</small>
            <strong>{label}</strong>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export function PromosaicoProject() {
  const { locale, t } = usePortfolio();
  const sections = APP_STORIES[locale].promosaico;
  const [active, setActive] = useState("scale");
  const tabs = useRef(null);
  const copy = ui[locale];
  const lang = locale === "pt" ? "pt-BR" : "en-US";
  const number = new Intl.NumberFormat(lang);
  const { window24h, cumulative } = sections.find(
    (section) => section.id === "scale",
  );
  const end = new Date(window24h.end);
  const dates = new Intl.DateTimeFormat(lang, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
  const time = new Intl.DateTimeFormat(lang, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Sao_Paulo",
  }).format(end);
  function navigate(event, index) {
    let next;
    switch (event.key) {
      case "Home":
        next = 0;
        break;
      case "End":
        next = sections.length - 1;
        break;
      case "ArrowDown":
      case "ArrowRight":
        next = (index + 1) % sections.length;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        next = (index + sections.length - 1) % sections.length;
        break;
      default:
        return;
    }
    event.preventDefault();
    setActive(sections[next].id);
    tabs.current.querySelectorAll('[role="tab"]')[next].focus();
  }

  return (
    <section
      id="promosaico"
      className="promosaico-highlight section-frame"
      aria-labelledby="promosaico-title"
    >
      <div className="promosaico-card">
        <header className="promo-header">
          <div className="promo-intro">
            <div className="promo-name">
              <img
                src={assetUrl("/assets/brand/promosaico.svg")}
                width="52"
                height="52"
                alt={copy.logo}
                loading="lazy"
              />
              <div>
                <p className="eyebrow">
                  {t(
                    project.primary
                      ? "primaryPersonalProject"
                      : "personalProject",
                  )}
                </p>
                <h2 id="promosaico-title">{project.name}</h2>
              </div>
            </div>
            <p className="promo-summary">{project.description[locale]}</p>
            <div className="promosaico-project-links">
              <a href={project.href} target="_blank" rel="noreferrer">
                {t("promosaicoWebsite")} <Icon name="external" size={14} />
              </a>
              <a href={project.appStoreHref} target="_blank" rel="noreferrer">
                {t("promosaicoAppStore")} <Icon name="external" size={14} />
              </a>
            </div>
          </div>
          <div className="promo-metrics">
            <div
              className="promo-metric-group"
              role="group"
              aria-labelledby="promosaico-daily-period"
            >
              <p className="promo-window" id="promosaico-daily-period">
                <strong lang="en">DAILY</strong>
                <span>
                  {copy.window}{" "}
                  <time dateTime={window24h.end}>
                    {dates.format(end)} · {time}
                  </time>{" "}
                  ({copy.zone})
                </span>
              </p>
              <dl>
                <div>
                  <dt>{copy.writes}</dt>
                  <MetricCount
                    count={window24h.writes}
                    copy={copy}
                    number={number}
                  />
                </div>
                <div>
                  <dt>{copy.prices}</dt>
                  <MetricCount
                    count={window24h.prices}
                    minimum
                    copy={copy}
                    number={number}
                  />
                </div>
              </dl>
            </div>
            {cumulative && (
              <div
                className="promo-metric-group"
                role="group"
                aria-labelledby="promosaico-total-period"
              >
                <p className="promo-window" id="promosaico-total-period">
                  <strong>TOTAL</strong>
                  <span>
                    {copy.totalThrough}{" "}
                    <time dateTime={cumulative.asOf}>
                      {dates.format(new Date(cumulative.asOf + "T12:00:00Z"))}
                    </time>
                  </span>
                </p>
                <dl>
                  {["writes", "prices"].map((key) => {
                    const { count, qualifier, since } = cumulative[key];
                    return (
                      <div key={key}>
                        <dt>
                          {copy[key]}{" "}
                          <small>
                            {copy.since}{" "}
                            <time dateTime={since}>
                              {dates.format(new Date(since + "T12:00:00Z"))}
                            </time>
                          </small>
                        </dt>
                        <MetricCount
                          count={count}
                          minimum={qualifier === "at_least"}
                          copy={copy}
                          number={number}
                        />
                      </div>
                    );
                  })}
                </dl>
              </div>
            )}
          </div>
        </header>
        <div className="promo-explorer">
          <div
            className="promo-tabs"
            role="tablist"
            aria-orientation="vertical"
            aria-label={copy.topics}
            ref={tabs}
          >
            {sections.map((section, index) => (
              <button
                type="button"
                role="tab"
                id={"promosaico-tab-" + section.id}
                aria-controls={"promosaico-panel-" + section.id}
                aria-selected={active === section.id}
                tabIndex={active === section.id ? 0 : -1}
                key={section.id}
                onKeyDown={(e) => navigate(e, index)}
                onClick={() => setActive(section.id)}
              >
                <Icon name={topicIcons[section.id]} size={18} />
                <span>{section.title}</span>
              </button>
            ))}
          </div>
          <div className="promo-reading">
            {sections.map((section) => (
              <div
                key={section.id}
                className="promo-panel"
                role="tabpanel"
                id={"promosaico-panel-" + section.id}
                aria-labelledby={"promosaico-tab-" + section.id}
                tabIndex={0}
                hidden={active !== section.id}
              >
                <ul className="promo-bullets">
                  {section.paragraphs.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {section.id === "scale" ? (
                  <DailyChart
                    section={section}
                    locale={lang}
                    copy={copy}
                    number={number}
                  />
                ) : section.id === "cache" ? (
                  <CacheChart
                    timings={section.timings}
                    copy={copy}
                    number={number}
                  />
                ) : (
                  <ProcessDiagram topic={section.id} copy={copy} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
