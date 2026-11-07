<script setup lang="ts">
import { ArrowDown, ArrowDownRight, ArrowRight, ArrowUp, ArrowUpRight, CalendarDays, ChartNoAxesCombined, Check, CheckCheck, LayoutDashboard, LockKeyhole, Mountain, MoveUpRight, RefreshCw, Route, ShieldCheck, Sparkles } from 'lucide-vue-next';
import { useWindowScroll } from '@vueuse/core';
import { Button } from '~/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '~/components/ui/accordion';
import { activityReturnTo } from '#shared/utils/activity-views';
import LandingSignIn from '~/components/landing/LandingSignIn.vue';
import LandingActivityPreview from '~/components/landing/LandingActivityPreview.vue';
import '~/assets/styles/landing.css';

const route = useRoute();
const { y: scrollY } = useWindowScroll();
const stravaAuthUrl = computed(() => '/api/strava/auth?returnTo=' + encodeURIComponent(activityReturnTo(route.query.returnTo)));
function scrollToSection(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target instanceof Element)) return;

  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;

  event.preventDefault();
  // Keep section navigation out of the address bar and browser history.
  if (window.location.hash) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
  target.focus({ preventScroll: true });
  target.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'start',
  });
}

definePageMeta({ layout: 'login' });
useSeoMeta({
  title: 'Every effort. A clearer picture.',
  description: 'Bring your Strava activities, training trends, AI insights and weekly plans together. See the bigger picture behind every run, ride and swim.',
  ogTitle: 'Every effort. A clearer picture.',
  ogDescription: 'Your activities. Your insights. Your next move. A new perspective on your Strava training.',
});
useHead({ link: [{ rel: 'preload', as: 'image', href: '/images/landing/mountain-trail.jpg' }] });
const features = [
  { number: '01', icon: LayoutDashboard, title: 'Your data. Your dashboard.', text: 'Switch between tables, charts and a custom dashboard. Keep the sports, dates and metrics that matter to you.' },
  { number: '02', icon: Sparkles, title: 'Make sense of the effort.', text: 'Turn your activity history into AI-assisted analysis, with your goals and training context in the picture.' },
  { number: '03', icon: CalendarDays, title: 'Give your week direction.', text: 'Plan your sessions, build a training week and compare what you planned with what you actually did.' },
];
const week = [
  { day: 'MON', date: '12', title: 'Easy run', detail: '6 km · Conversational pace', type: 'run', done: true },
  { day: 'TUE', date: '13', title: 'Endurance ride', detail: '45 km · Steady effort', type: 'ride', done: true },
  { day: 'WED', date: '14', title: 'Room to recover', detail: 'Rest day', type: 'rest', done: false },
  { day: 'THU', date: '15', title: 'Tempo run', detail: '8 km · Focused session', type: 'run', done: false },
];
const faqs = [
  { question: 'How do I get started?', answer: 'Log in with your Strava account and authorize the connection. Once you are in, synchronize your activities to explore your history, charts and calendar.' },
  { question: 'Is this only for running?', answer: 'No. Explore running, cycling, swimming and other activities recorded in Strava. Filter by sport to keep distances and training trends relevant to the activity you are looking at.' },
  { question: 'Can I make the dashboard my own?', answer: 'Yes. Choose the blocks you want, change their width and order, and save your layout. Shared sport and date filters work across Table, Charts and Custom, and you can save filter presets for later.' },
  { question: 'What does the AI analysis do?', answer: 'It uses your selected activities and the training context you provide to generate an analysis or training plan. You can save the result and revisit it in your analysis history. Treat it as an additional perspective when making your own training decisions.' },
  { question: 'Can I disconnect my Strava account?', answer: 'Yes. The app has separate actions for logging out and disconnecting your Strava account, available in the application navigation.' },
];
</script>

<template>
  <div id="top" class="landing" tabindex="-1" @click="scrollToSection">
    <a class="landing-skip" href="#main-content">Skip to content</a>
    <header class="landing-header">
      <div class="landing-container nav-inner">
        <a class="landing-brand" href="#top" aria-label="Data Analysis home"><img src="/logo.png?v=2" alt="" width="35" height="35"><span>data<span class="brand-accent">analysis</span><small>A NEW PERSPECTIVE ON YOUR TRAINING</small></span></a>
        <nav class="landing-nav" aria-label="Page navigation"><a href="#explore">Explore the app</a><a href="#insights">AI insights</a><a href="#planning">Your training</a></nav>
        <LandingSignIn :href="stravaAuthUrl" compact />
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <section class="landing-hero" aria-labelledby="hero-title">
        <div class="landing-container hero-grid">
          <div class="hero-copy">
            <span class="eyebrow"><span class="status-dot" />BUILT AROUND YOUR STRAVA ACTIVITIES</span>
            <h1 id="hero-title">Every effort.<br>A clearer<br><em>picture.</em><span class="heading-mark" aria-hidden="true">↗</span></h1>
            <p>You put in the work.<br>Now see where it’s taking you.</p>
            <p class="hero-description">Bring your activities, training insights and next steps together. Less digging through data. More purpose behind every session.</p>
            <div class="hero-actions"><LandingSignIn :href="stravaAuthUrl" /><a class="text-link" href="#explore">Take a look inside <ArrowDown :size="16" aria-hidden="true" /></a></div>
            <div class="hero-trust"><ShieldCheck :size="15" aria-hidden="true" /><span>Connect with Strava. Disconnect anytime.</span></div>
          </div>
          <div class="hero-visual">
            <img class="hero-photo" src="/images/landing/mountain-trail.jpg" alt="Hikers following a mountain trail through an open alpine landscape" width="1800" height="1200" fetchpriority="high">
            <div class="photo-shade" />
            <span class="photo-coordinate"><Mountain :size="16" aria-hidden="true" /> GO FURTHER. UNDERSTAND MORE.</span>
            <div class="photo-caption"><span>Outside is where<br>the story starts.</span><ArrowUpRight :size="45" :stroke-width="1" aria-hidden="true" /></div>
            <div class="hero-stat"><div class="hero-stat-icon"><ChartNoAxesCombined :size="22" aria-hidden="true" /></div><div><span>Small steps. Visible progress.</span><strong>See your bigger picture.</strong></div><svg viewBox="0 0 90 40" fill="none" aria-hidden="true"><path d="m2 35 13-9 12 4 12-15 12 7 12-12 12 4 13-12" stroke="#fc783f" stroke-width="2.5" /></svg></div>
            <span class="photo-index">01 / THE JOURNEY</span>
          </div>
        </div>
        <div class="landing-container hero-bottom"><span>FOR THE EVERYDAY ATHLETE. AND THE NEXT BIG GOAL.</span><a href="#explore" aria-label="Scroll to explore the app"><ArrowDownRight :size="24" aria-hidden="true" /></a></div>
      </section>

      <section class="capabilities-band" aria-label="Application capabilities"><div class="landing-container capabilities-inner"><span><RefreshCw aria-hidden="true" /> Strava sync</span><span><ChartNoAxesCombined aria-hidden="true" /> Training trends</span><span><LayoutDashboard aria-hidden="true" /> Custom dashboards</span><span><Sparkles aria-hidden="true" /> AI analysis</span><span><CalendarDays aria-hidden="true" /> Weekly planning</span></div></section>

      <section id="explore" tabindex="-1" class="landing-section explore-section" aria-labelledby="explore-title">
        <div class="landing-container">
          <div class="section-intro"><div><span class="eyebrow muted-eyebrow">01 / SEE THE BIGGER PICTURE</span><h2 id="explore-title">More than a history.<br><span class="subtle">A view of your progress.</span></h2></div><p>A run is a run. A month of runs tells a story.<br>Find the patterns across your sports, your weeks and the work you keep showing up for.</p></div>
          <div class="overview-grid"><LandingActivityPreview /><div class="overview-copy"><span class="section-symbol"><Route :size="29" :stroke-width="1.5" aria-hidden="true" /></span><h3>All your effort.<br>One place to explore.</h3><p>From the details of a single activity to the shape of a whole season. Move between views without losing your focus.</p><ul class="feature-checks"><li><Check aria-hidden="true" /> Filter by sport and date range</li><li><Check aria-hidden="true" /> Track distance and training time</li><li><Check aria-hidden="true" /> Arrange your own dashboard</li><li><Check aria-hidden="true" /> Save your favorite filter presets</li></ul><a class="text-link" href="#planning">And put it into practice <ArrowRight :size="16" aria-hidden="true" /></a></div></div>
          <div class="feature-columns"><article v-for="feature in features" :key="feature.number"><div class="feature-number"><component :is="feature.icon" :size="23" :stroke-width="1.5" aria-hidden="true" /><span>{{ feature.number }}</span></div><h3>{{ feature.title }}</h3><p>{{ feature.text }}</p></article></div>
        </div>
      </section>

      <section id="insights" tabindex="-1" class="landing-section insights-section" aria-labelledby="insights-title">
        <div class="landing-container insights-grid">
          <div class="insights-photo"><img src="/images/landing/cycling.jpg" alt="Cyclist riding along an open road surrounded by a green landscape" width="1100" height="1400" loading="lazy"><div class="photo-shade" /><span class="photo-coordinate">LESS GUESSWORK. MORE DIRECTION.</span><div class="photo-caption"><span>The numbers matter.<br>So does the meaning.</span></div></div>
          <div class="insights-copy"><span class="eyebrow muted-eyebrow">02 / CONNECT THE DOTS</span><h2 id="insights-title">Your data has a story.<br><em>Get to the insight.</em></h2><p>Distance and time are just the beginning. Add your goals and training context, then let AI help you reflect on the work behind the numbers.</p><div class="insight-note"><div class="insight-note-title"><Sparkles :size="18" aria-hidden="true" /><span>A DIFFERENT PERSPECTIVE</span><span class="sample-tag">Example insight</span></div><h3>Consistency is part of the story.</h3><p>Looking at your training across several weeks can reveal patterns that a single activity cannot. Use those patterns to reflect on your next training block.</p><div class="insight-tags"><span>Training context</span><span>Longer-term trends</span></div></div><p class="insight-footnote">AI-assisted analysis and training plans, with a history you can return to. Your experience and judgment stay part of the process.</p><a class="text-link" :href="stravaAuthUrl">Find your next insight <ArrowUpRight :size="17" aria-hidden="true" /></a></div>
        </div>
      </section>

      <section id="planning" tabindex="-1" class="landing-section planning-section" aria-labelledby="planning-title"><div class="landing-container planning-grid"><div class="planning-copy"><span class="eyebrow muted-eyebrow">03 / MAKE ROOM FOR WHAT’S NEXT</span><h2 id="planning-title">A little structure.<br><span class="subtle">A week with purpose.</span></h2><p>Turn an intention into a plan. Build sessions around your week, copy workouts that work for you and compare the plan with your recorded activities.</p><div class="planning-points"><div><CalendarDays aria-hidden="true" /><span><strong>Plan your sessions</strong><small>Keep your week in view, across sports.</small></span></div><div><CheckCheck aria-hidden="true" /><span><strong>Connect plans with real effort</strong><small>Compare planned and completed training.</small></span></div></div><a class="text-link" :href="stravaAuthUrl">Give your next week a plan <ArrowUpRight :size="17" aria-hidden="true" /></a></div><div class="week-preview"><div class="week-header"><div><span class="mini-label">YOUR TRAINING CALENDAR</span><h3>A week in motion</h3></div><CalendarDays :size="22" aria-hidden="true" /></div><div class="week-subhead"><span>A sample training week</span><span class="sample-tag">Sample data</span></div><div v-for="day in week" :key="day.day" class="week-row" :class="'week-' + day.type"><div class="week-date"><span>{{ day.day }}</span><strong>{{ day.date }}</strong></div><div class="week-session"><strong>{{ day.title }}</strong><span>{{ day.detail }}</span></div><Check v-if="day.done" class="week-complete" :size="18" aria-label="Completed" /><span v-else class="week-state">{{ day.type === 'rest' ? 'Recover' : 'Planned' }}</span></div><div class="week-bottom"><span class="status-dot" />Every session has its place. So does rest.</div></div></div></section>

      <section class="getting-started" aria-labelledby="start-title"><div class="landing-container"><div class="start-heading"><span class="eyebrow muted-eyebrow">YOUR NEXT STEP</span><h2 id="start-title">From activity to clarity.</h2></div><div class="steps-grid"><article><span class="step-number">01 <MoveUpRight :size="18" aria-hidden="true" /></span><h3>Connect your Strava</h3><p>Log in with the account you already use to record your activities.</p></article><article><span class="step-number">02 <MoveUpRight :size="18" aria-hidden="true" /></span><h3>Bring in your training</h3><p>Synchronize your history and explore it through the views that suit you.</p></article><article><span class="step-number">03 <MoveUpRight :size="18" aria-hidden="true" /></span><h3>Find your direction</h3><p>Explore trends, get an AI perspective and build your next training week.</p></article></div></div></section>

      <section class="landing-section faq-section" aria-labelledby="faq-title"><div class="landing-container faq-grid"><div><span class="eyebrow muted-eyebrow">GOOD TO KNOW</span><h2 id="faq-title">Before you<br>head out.</h2><p>A few things about your<br>new training companion.</p><LockKeyhole :size="28" :stroke-width="1.5" class="faq-lock" aria-hidden="true" /></div><Accordion type="single" collapsible class="landing-faq"><AccordionItem v-for="(faq, index) in faqs" :key="faq.question" :value="'faq-' + index"><AccordionTrigger>{{ faq.question }}</AccordionTrigger><AccordionContent>{{ faq.answer }}</AccordionContent></AccordionItem></Accordion></div></section>

      <section class="final-cta" aria-labelledby="cta-title"><div class="landing-container cta-inner"><div><span class="eyebrow">THE NEXT CHAPTER STARTS WITH YOU</span><h2 id="cta-title">You bring the effort.<br>We’ll bring <em>the perspective.</em></h2><p>Your next insight is already in your training.</p><LandingSignIn :href="stravaAuthUrl" /></div><ArrowUpRight class="cta-arrow" :stroke-width=".7" aria-hidden="true" /></div></section>
    </main>
    <footer class="landing-footer"><div class="landing-container footer-inner"><a href="#top" class="landing-brand"><img src="/logo.png?v=2" alt="" width="28" height="28"><span>data<span class="brand-accent">analysis</span></span></a><span>Built for the work you put in.</span><small>© {{ new Date().getFullYear() }} Data Analysis Application</small><span class="photo-credit">Photography via <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a></span></div></footer>
    <Button v-show="scrollY > 200" as="a" href="#top" size="icon-lg" class="back-top rounded-full shadow-lg" aria-label="Back to top" title="Back to top">
      <ArrowUp aria-hidden="true" />
    </Button>
  </div>
</template>
