import { setRequestLocale } from "next-intl/server";
import Hero from "@/components/Hero";
import HeroArt from "@/components/HeroArt";
import HeroMachineLazy from "@/components/HeroMachineLazy";
import WhyMotherCAD from "@/components/WhyMotherCAD";
import { Business, CtaBand, Effect, News, Pipeline } from "@/components/Sections";
import Story from "@/components/story/Story";
import { getAllNews } from "@/lib/news";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const news = getAllNews(locale);
  return (
    <>
      <div className="relative">
        <HeroArt />
        <HeroMachineLazy />
        <div className="relative">
          <Hero />
          <WhyMotherCAD />
        </div>
      </div>
      <Effect />
      <Story />
      <div className="h-24 bg-black" />
      <Business />
      <Pipeline />
      {news.length > 0 && <News items={news} locale={locale} />}
      <CtaBand />
    </>
  );
}
