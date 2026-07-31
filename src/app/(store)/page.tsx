import { PageShell } from "@/components/shared/PageShell";
import { HeroSection } from "@/components/home/HeroSection";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { BestSellers } from "@/components/home/BestSellers";
import { SocialProof } from "@/components/home/SocialProof";
import { PcBuilder } from "@/components/home/PcBuilder";
import { GadgetAdvisor } from "@/components/home/GadgetAdvisor";

export default function HomePage() {
  return (
    <PageShell withBackground={false}>
      <HeroSection />
      <CategoryGrid />
      <BestSellers />
      <SocialProof />
      <PcBuilder />
      <GadgetAdvisor />
    </PageShell>
  );
}
