import { SiteFooter } from "../components/layout/SiteFooter";
import { SiteHeader } from "../components/layout/SiteHeader";
import { CtaBanner } from "../features/landing/CtaBanner";
import { FeatureSection } from "../features/landing/FeatureSection";
import { HeroSection } from "../features/landing/HeroSection";
import { WorkflowSection } from "../features/landing/WorkflowSection";

export default function LandingPage() {
  return (
    <div className="landing">
      <SiteHeader />
      <main>
        <HeroSection />
        <FeatureSection />
        <WorkflowSection />
        <CtaBanner />
      </main>
      <SiteFooter />
    </div>
  );
}
