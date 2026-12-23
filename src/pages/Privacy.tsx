import { LegalLayout } from "./LegalLayout";

export default function Privacy() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        This Privacy Policy explains how <strong>The Map Organization</strong> (“we,” “us”) handles
        information when you play <strong>Stay In Your Lane</strong> at stayinyourlane.themaporg.com
        or any preview URL we publish for playtesting. The Map Organization’s home on the web is{" "}
        <a href="https://themaporg.com">themaporg.com</a>.
      </p>
      <p>Effective date: December 23, 2026.</p>

      <h2>Who we are</h2>
      <p>
        Stay In Your Lane is a browser game published by The Map Organization. You do not need an
        account to play. We do not ask for your name, email, phone number, or payment details inside
        the game.
      </p>

      <h2>Information stored on your device</h2>
      <p>
        The game uses your browser’s <code>localStorage</code> to remember two personal records on
        this device only:
      </p>
      <ul>
        <li>Personal best Life Points</li>
        <li>Highest Stage Reached</li>
      </ul>
      <p>
        Those values stay in your browser. They are not sent to The Map Organization. Clearing site
        data in your browser deletes them. We do not use this storage to identify you across other
        websites.
      </p>

      <h2>Share Your Run</h2>
      <p>
        If you tap <strong>Share Your Run</strong>, the game prepares a scorecard with Stage Reached,
        Life Points, Legacy Rank, and the game URL. On phones that support it, sharing uses{" "}
        <code>navigator.share</code>. Otherwise the scorecard is copied to your clipboard. We do not
        receive that share unless you send it yourself through TikTok, Reels, SMS, or another app.
      </p>

      <h2>Advertising: Google AdSense and H5 Games Ads</h2>
      <p>
        Stay In Your Lane may show paced interstitial ads at stage changes or restarts, and optional
        rewarded ads through Google AdSense / Google H5 Games Ads or, when hosted there, CrazyGames.
        A rewarded ad is offered only if you choose{" "}
        <strong>Watch Short Ad — Escape &amp; Second Chance</strong> after an Endless Losing Highway
        trap, Game Over, or Broke screen. You can always Restart instead.
      </p>
      <p>
        When a live AdSense Publisher ID is configured, Google may use cookies, local storage, device
        identifiers, IP address, and similar technologies to serve, measure, and limit ads, and to
        prevent fraud. Google’s use of advertising cookies is described in{" "}
        <a href="https://policies.google.com/technologies/ads">How Google uses cookies in advertising</a>{" "}
        and the{" "}
        <a href="https://policies.google.com/privacy">Google Privacy Policy</a>. You can manage ad
        personalization at{" "}
        <a href="https://adssettings.google.com">Google Ads Settings</a>.
      </p>
      <p>
        Until a Publisher ID is configured, the game runs a built-in Demo Preview Mode: a short
        on-screen countdown stands in for a live ad so testers can try the second-chance flow. Demo
        Preview Mode does not load Google ads.
      </p>
      <p>
        Our ads.txt file lists authorized digital sellers once The Map Organization’s AdSense
        Publisher ID is added.
      </p>

      <h2>Hosting and technical logs</h2>
      <p>
        The site is delivered by a web host or preview service. Like most websites, that host may
        automatically receive standard technical data such as IP address, browser type, and request
        time in server logs. We use that only to operate and secure the game.
      </p>

      <h2>Children</h2>
      <p>
        Stay In Your Lane is a life-skills highway game. It is not directed at children under 13, and
        we do not knowingly collect personal information from children. If you believe a child has
        sent us personal information, contact us through themaporg.com and we will delete it.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Play without watching any ad.</li>
        <li>Clear localStorage / site data to erase personal bests on this device.</li>
        <li>Use browser or Google ad settings to limit advertising cookies when live ads are on.</li>
      </ul>

      <h2>Changes</h2>
      <p>
        We may update this policy as the game, sponsors, or ad setup change. The effective date at
        the top will change when we do.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy: visit <a href="https://themaporg.com">themaporg.com</a> or email{" "}
        <a href="mailto:privacy@themaporg.com">privacy@themaporg.com</a>.
      </p>
    </LegalLayout>
  );
}
