import type { ReactNode } from 'react';
import { BezelFrame, BrassPlate, SonarFilterDefs } from './ConsoleParts';

/** Dead scope for 404s and crashes: a flat trace and a way back. */
export function LostContact({ code, message, children }: { code: string; message: string; children: ReactNode }) {
  return (
    <div className="sonar-console min-h-screen flex items-center justify-center px-4 py-10">
      <SonarFilterDefs />
      <main className="w-full max-w-[720px] flex flex-col gap-6">
        <BrassPlate className="self-start text-base sm:text-xl">ECHO)))LOCATION · LOCATOR MK I</BrassPlate>
        <BezelFrame padding={16}>
          <div className="sonar-scope relative overflow-hidden rounded-[16px] aspect-[16/10] flex flex-col items-center justify-center gap-3 px-6 text-center">
            <svg aria-hidden="true" viewBox="0 0 400 60" className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-16 opacity-60" preserveAspectRatio="none">
              <polyline fill="none" stroke="rgb(var(--sonar-phosphor))" strokeWidth="1.5" points="0,30 150,30 160,22 168,38 176,30 400,30" />
            </svg>
            <h1 className="relative m-0 font-crt sonar-phosphor-text text-[clamp(44px,10vw,84px)] leading-none">LOST CONTACT</h1>
            <p className="relative m-0 font-crt sonar-phosphor-text opacity-80 text-lg sm:text-2xl tracking-[0.12em]">{code}</p>
            <p className="relative m-0 font-typewriter text-sonar-text/85 text-sm sm:text-base max-w-md">{message}</p>
            <div aria-hidden="true" className="sonar-scanlines absolute inset-0 pointer-events-none" />
          </div>
        </BezelFrame>
        <div className="flex flex-wrap gap-5 px-1">{children}</div>
      </main>
    </div>
  );
}
