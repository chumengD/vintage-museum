import { BookOpen, FolderPlus, History, MessageSquareHeart } from "lucide-react";
import { useI18n } from "../components/I18nContext";

export default function HelpPage() {
  const { t } = useI18n();

  const steps = [
    {
      no: t("help.step1No"),
      title: t("help.step1Title"),
      desc: t("help.step1Desc"),
      Icon: BookOpen,
    },
    {
      no: t("help.step2No"),
      title: t("help.step2Title"),
      desc: t("help.step2Desc"),
      Icon: FolderPlus,
    },
    {
      no: t("help.step3No"),
      title: t("help.step3Title"),
      desc: t("help.step3Desc"),
      Icon: History,
    },
    {
      no: t("help.step4No"),
      title: t("help.step4Title"),
      desc: t("help.step4Desc"),
      Icon: MessageSquareHeart,
    },
  ];

  return (
    <div className="page max-w-[1280px]">
      <p className="eyebrow">{t("help.eyebrow")}</p>
      <section className="my-7 grid gap-8 pb-2 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <div>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">{t("help.title")}</h1>
          <p className="mt-5 font-serif text-lg leading-8 text-ink md:text-xl">{t("help.lead")}</p>
        </div>
        <aside className="border-l-2 border-vermilion pl-5">
          <p className="font-serif text-base leading-8 text-[#615e54]">{t("help.callout")}</p>
        </aside>
      </section>

      <section className="my-12">
        <h2 className="section-title">
          <span className="eyebrow">01</span>
          {t("help.sec1Title")}
        </h2>
        <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-4 text-base leading-8 text-[#46443d]">
            <p>{t("help.sec1P1")}</p>
            <p>{t("help.sec1P2")}</p>
          </div>
          <aside className="border border-ink bg-card p-6 shadow-[4px_5px_0_#1e1d1820]">
            <p className="eyebrow mb-2">{t("help.sec1HighlightEyebrow")}</p>
            <h3 className="mb-3 text-xl font-bold">{t("help.sec1HighlightTitle")}</h3>
            <p className="text-sm leading-7 text-muted">{t("help.sec1HighlightBody")}</p>
          </aside>
        </div>
      </section>

      <section className="my-12">
        <h2 className="section-title">
          <span className="eyebrow">02</span>
          {t("help.sec2Title")}
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ no, title, desc, Icon }) => (
            <article key={no} className="border border-line bg-card p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="eyebrow">{no}</span>
                <Icon size={18} className="text-muted" aria-hidden="true" />
              </div>
              <h3 className="mb-3 text-xl font-bold">{title}</h3>
              <p className="text-sm leading-7 text-muted">{desc}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
