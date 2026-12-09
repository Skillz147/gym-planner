import { AppViews } from "@/components/app-views";
import Image from "next/image";

export default function HomePage() {
  return (
    <>
      <section className="relative h-36 w-full overflow-hidden">
        <Image
          src="/images/hero.jpg"
          alt="Person training in a gym — photo by Unsplash (see ATTRIBUTION.md)"
          fill
          className="object-cover"
          priority
          sizes="512px"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
      </section>
      <AppViews />
    </>
  );
}