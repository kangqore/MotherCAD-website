import { setRequestLocale } from "next-intl/server";
import Hero from "@/components/Hero";
import HeroArt from "@/components/HeroArt";
import WhyCadcom from "@/components/WhyCadcom";
import { Business, Community, CtaBand, Effect, InAction, News, Partners, Pipeline, SmartFactory } from "@/components/Sections";
import { getAllNews } from "@/lib/news";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <div className="relative">
        <HeroArt />
        <div className="relative">
          <Hero />
          <WhyCadcom />
        </div>
      </div>
      <Effect />
      <SmartFactory />
      <News items={getAllNews(locale)} locale={locale} />
      <InAction />
      <Business />
      <Pipeline />
      <Community />
      <Partners />
      <CtaBand />
    </>
  );
}
