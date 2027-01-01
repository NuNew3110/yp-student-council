import StitchFrame from "@/components/StitchFrame";
import WelcomeMarquee from "@/components/WelcomeMarquee";

export default function Home() {
  return (
    <>
      <WelcomeMarquee />
      <StitchFrame
        title="SCYP STUDENT COUNCIL"
        pageKey="home"
        desktopSrc="/stitch/home/desktop.html"
        mobileSrc="/stitch/home/mobile.html"
      />
    </>
  );
}
