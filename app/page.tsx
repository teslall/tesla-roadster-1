import { Header } from "@/components/navigation/Header";
import { Hero } from "@/components/sections/Hero";
import { EditorialShowcase } from "@/components/sections/EditorialShowcase";
import { OutOfThisWorld } from "@/components/sections/OutOfThisWorld";
import { BeyondLimitsOfPhysics } from "@/components/sections/BeyondLimitsOfPhysics";
import { GravityDefying } from "@/components/sections/GravityDefying";
import { PerformanceConfigs } from "@/components/sections/PerformanceConfigs";
import { SeeForYourself } from "@/components/sections/SeeForYourself";
import { Disclosures } from "@/components/sections/Disclosures";
import { ClosingCta } from "@/components/sections/ClosingCta";
import { CustomerSupport } from "@/components/sections/CustomerSupport";
import { Footer } from "@/components/sections/Footer";
import { ExperienceProvider } from "@/components/navigation/ExperienceProvider";

export default function Page() {
  return (
    <ExperienceProvider>
      <main className="flex-1 relative">
        <Header />
        <Hero />
        <EditorialShowcase />
        <OutOfThisWorld />
        <BeyondLimitsOfPhysics />
        <GravityDefying />
        <PerformanceConfigs />
        <SeeForYourself />
        <Disclosures />
        <ClosingCta />
        <CustomerSupport />
        <Footer />
      </main>
    </ExperienceProvider>
  );
}
