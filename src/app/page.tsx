import { PageShell } from "@/components/shared/PageShell";
import { HeroSection } from "@/components/home/HeroSection";
import { TrustBanner } from "@/components/home/TrustBanner";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { BestSellers } from "@/components/home/BestSellers";
import { SocialProof } from "@/components/home/SocialProof";
import { GadgetAdvisor } from "@/components/home/GadgetAdvisor";

export default function HomePage() {
  return (
    <PageShell>
      <HeroSection />
      <TrustBanner />
      <CategoryGrid />
      <BestSellers />
      <SocialProof />
      <GadgetAdvisor />
    </PageShell>
  );
}
