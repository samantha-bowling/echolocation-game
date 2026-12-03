import { useNavigate } from 'react-router-dom';
import { ConsolePage, PaperSheet } from '@/components/sonar/ConsoleParts';

const link = 'text-[#2C3D8A] underline underline-offset-2 hover:text-[#1E4F8C]';

export function Credits() {
  const navigate = useNavigate();
  return (
    <ConsolePage title="CREDITS" onBack={() => navigate('/')}>
      <div className="flex justify-center">
        <PaperSheet rotate={-0.8} className="w-full max-w-[640px] px-6 py-9 sm:px-12 sm:py-12 text-[16px] sm:text-[17px] leading-7" aria-label="Credits">
          <div className="sonar-scope rounded-lg px-4 py-6 text-center mb-8">
            <span className="font-crt sonar-phosphor-text text-[clamp(36px,9vw,64px)] leading-none">echo)))location</span>
            <span className="block font-crt sonar-phosphor-text opacity-80 tracking-[0.24em] text-sm sm:text-base mt-1">FIND WHAT YOU CAN'T SEE</span>
          </div>
          <div className="flex flex-col gap-6" style={{ filter: 'url(#sonar-ink)' }}>
            <section>
              <h2 className="m-0 text-[13px] font-normal tracking-[0.22em]">CONCEPT AND DESIGN</h2>
              <p className="m-0 mt-1"><a className={link} href="https://samantha-bowling.com/" target="_blank" rel="noopener noreferrer">Samantha Bowling</a></p>
            </section>
            <section>
              <h2 className="m-0 text-[13px] font-normal tracking-[0.22em]">BUILT WITH</h2>
              <p className="m-0 mt-1"><a className={link} href="https://lovable.dev/invite/RFPUQB3" target="_blank" rel="noopener noreferrer">Lovable</a>, React 18 and TypeScript, Vite, Tailwind CSS, Radix UI and the Web Audio API.</p>
            </section>
            <section>
              <h2 className="m-0 text-[13px] font-normal tracking-[0.22em]">SOUND</h2>
              <p className="m-0 mt-1">Every ping and echo is synthesized live with oscillators and placed in 3D with HRTF panning.</p>
            </section>
            <section>
              <h2 className="m-0 text-[13px] font-normal tracking-[0.22em]">FEEDBACK</h2>
              <p className="m-0 mt-1">Found a bug or have an idea? <a className={link} href="mailto:hello@samantha-bowling.com">Send an email</a>.</p>
            </section>
          </div>
          <div className="mt-9 pt-4 border-t border-dashed border-sonar-ink/40 flex flex-wrap items-center justify-between gap-3 text-sm">
            <a className={link} href="https://funcool.games/" target="_blank" rel="noopener noreferrer">A funcool games project ↗</a>
            <span>© {new Date().getFullYear()} funcool games</span>
          </div>
        </PaperSheet>
      </div>
    </ConsolePage>
  );
}
