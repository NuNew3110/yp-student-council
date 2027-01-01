const WELCOME_MESSAGE =
  "คณะกรรมการสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์ ยินดีต้อนรับทุกท่าน";

const REPEATS = [0, 1, 2, 3];

export default function WelcomeMarquee() {
  return (
    <div
      role="region"
      aria-label="ข้อความต้อนรับจากสภานักเรียน"
      className="scyp-welcome-marquee"
    >
      <p className="sr-only">{WELCOME_MESSAGE}</p>
      <div className="scyp-welcome-marquee-track" aria-hidden="true">
        {[0, 1].map((group) => (
          <div key={group} className="scyp-welcome-marquee-group">
            {REPEATS.map((item) => (
              <span key={item} className="scyp-welcome-marquee-item">
                <span>{WELCOME_MESSAGE}</span>
                <span className="scyp-welcome-marquee-dot" aria-hidden="true">
                  •
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="scyp-welcome-marquee-static" aria-hidden="true">
        {WELCOME_MESSAGE}
      </p>
    </div>
  );
}
