import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ClipboardPlus, HeartPulse, ShieldPlus } from "lucide-react";
import { AppointmentForm } from "@/components/appointment-form";
import { SiteHeader } from "@/components/site-header";
import { StoryCarousel } from "@/components/story-carousel";
import { Button } from "@/components/ui/button";
import { developers, navigation, services } from "@/lib/content";

function SectionTag({ children }: { children: React.ReactNode }) {
  return <span className="section-tag">{children}</span>;
}

export default function Home() {
  return <div className="page-shell" id="home">
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-photo">
          <Image src="/images/clinical-consultation.webp" alt="A doctor and nurse reviewing notes with a patient in a hospital bed" fill preload sizes="(max-width: 680px) 100vw, 65vw" />
        </div>
        <div className="hero-intro">
          <h1 id="hero-title">Healthcare<br />Redefined<br />by Trust</h1>
          <Button asChild className="min-h-12 px-6 text-[0.95rem]">
            <Link href="/signup">Get started <ArrowRight size={17} aria-hidden="true" /></Link>
          </Button>
        </div>
        <div className="hero-caption">
          <p>Compassionate care for you and your family, from the first checkup to every stage of life.</p>
        </div>
      </section>

      <section className="inner-section about" id="about" aria-labelledby="about-title">
        <div className="stat-cluster" aria-label="BhashaCare at a glance">
          <div><strong>06</strong><span>Care services</span></div>
          <div><strong>01</strong><span>Care team</span></div>
          <div><strong>04</strong><span>Medical experts</span></div>
        </div>
        <div className="about-content">
          <div className="section-heading"><h2 id="about-title">Caring Beyond<br />Treatment</h2><SectionTag>Who we are</SectionTag></div>
          <div className="about-detail">
            <Image src="/images/care-team.webp" alt="Members of a clinical care team" width={127} height={115} />
            <div><p>Good care starts with a conversation. Our approach brings prevention, diagnostics, and specialist care together around the people we serve.</p>
              <Button asChild><a href="#contact">Book appointment</a></Button>
            </div>
          </div>
        </div>
      </section>

      <section className="inner-section services" id="services" aria-labelledby="services-title">
        <div className="section-heading inset-heading"><h2 id="services-title">Complete Healthcare<br />Under One Roof</h2><SectionTag>Our services</SectionTag></div>
        <div className="service-stack">{services.map(service => <article className="service-card" id={service.id} key={service.id}>
          <div className="service-photo"><Image src={"/images/" + service.image} alt={service.alt} fill sizes="(max-width: 680px) 88vw, 38vw" /></div>
          <div className="service-copy"><h3>{service.title}</h3><p>{service.description}</p></div>
        </article>)}</div>
      </section>

      <section className="inner-section stories" id="stories" aria-labelledby="stories-title">
        <div className="section-heading inset-heading"><h2 id="stories-title">Care Through<br />Our Patients’ Eyes</h2><SectionTag>Our stories</SectionTag></div>
        <div className="story-layout">
          <div className="report-folder" aria-hidden="true">
            <div className="paper back-paper"><ClipboardPlus /></div>
            <div className="paper front-paper"><strong>Care record</strong><HeartPulse /><i /><i /></div>
            <div className="folder-front"><ShieldPlus strokeWidth={1.4} /></div>
          </div>
          <StoryCarousel />
        </div>
      </section>

      <section className="inner-section team" id="team" aria-labelledby="team-title">
        <div className="section-heading"><SectionTag>Our Team</SectionTag><h2 id="team-title">Meet Our<br />Developers</h2></div>
        <div className="team-grid">{developers.map(person => <figure key={person.photo}>
          <div className="team-portrait">
            <div className="team-backdrop" aria-hidden="true" />
            <Image src={"/images/" + person.photo + ".webp"} alt={person.name} width={390} height={500} sizes="(max-width: 680px) 46vw, 28vw" />
          </div>
          <figcaption><strong>{person.name}</strong><span>{person.role}</span></figcaption>
        </figure>)}</div>
      </section>

      <section className="inner-section contact" id="contact" aria-labelledby="contact-title">
        <div className="contact-visual">
          <Image src="/images/care-coordinator.webp" alt="A smiling member of the care team" fill sizes="(max-width: 680px) 65vw, 30vw" />
        </div>
        <h2 id="contact-title">Receive<br />the love<br />and care</h2>
        <div className="contact-booking"><AppointmentForm /></div>
      </section>
    </main>
    <footer>
      <div className="footer-columns">
        <nav aria-label="Footer navigation"><a href="#home">Home</a>{navigation.map(item => <a href={"#" + item.id} key={item.id}>{item.label}</a>)}</nav>
        <nav aria-label="Care services">{services.map(service => <a href={"#" + service.id} key={service.id}>{service.title}</a>)}</nav>
        <div className="footer-contact"><strong>Get in touch</strong><a href="#contact">Request an appointment</a><p>BhashaCare demo clinic.</p></div>
      </div>
      <div className="footer-brand" aria-label="BhashaCare">BhashaCare<span>+</span></div>
    </footer>
  </div>;
}
