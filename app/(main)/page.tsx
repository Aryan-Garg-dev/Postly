import { HomeHero } from "@/components/web/home-hero";
import { FeatureStrip, TopicsSection, TrendingSection } from "@/components/web/home-sections";

export default function Home() {
  return (
    <>
      <HomeHero />
      <TrendingSection />
      <FeatureStrip />
      <TopicsSection />
    </>
  );
}
