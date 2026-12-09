import React from 'react';
import { Link } from 'react-router-dom';
import { Icon, IconName } from '../ui/Icon';
import { BrandMark, DemoClock } from '../ui/Ht';
import { PATH } from '../../routers/routerPath';

export interface AuthPoint { icon?: IconName; step?: number; active?: boolean; done?: boolean; statusLabel?: string; title: string; text: string }

interface Props {
  eyebrow: string;
  headline: string;
  lede?: string;
  points: AuthPoint[];
  foot?: string;
  asideFoot?: React.ReactNode;
  barRight: React.ReactNode;
  narrow?: boolean;
  logoHeight?: number;
  children: React.ReactNode;
}

export const AuthShell: React.FC<Props> = ({ eyebrow, headline, lede, points, foot, asideFoot, barRight, narrow, children }) => (
  <div className="ht ht-auth">
    <header className="ht-auth__bar">
      <Link className="ht-brand" to={PATH.landing}>
        <BrandMark />
        <span className="ht-brand__text">
          <span>HorseTrack</span>
          <small>Equine OS 2.0</small>
        </span>
      </Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <DemoClock />
        {barRight}
      </div>
    </header>
    <main className="ht-auth__main">
      <div className={`ht-auth__shell${narrow ? ' ht-auth__shell--narrow' : ''}`}>
        <aside className="ht-auth__aside">
          <div>
            <div className="ht-auth__eyebrow">{eyebrow}</div>
            <h2 className="ht-auth__headline">{headline}</h2>
            {lede && <p className="ht-auth__lede">{lede}</p>}
          </div>
          <ul className="ht-auth__points">
            {points.map((p) => (
              <li key={p.title} data-active={p.active || undefined} data-done={p.done || undefined}>
                <span
                  className="ht-tile"
                  style={p.step ? { font: '700 13px/1 var(--font-sans)', ...(p.active || p.done ? { background: 'var(--emerald)', color: '#ffffff' } : {}) } : undefined}
                >
                  {p.done ? <Icon name="check" size={15} /> : (p.step ?? (p.icon && <Icon name={p.icon} />))}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong>
                    <span>{p.title}</span>
                    {p.statusLabel && <em className="ht-auth__step-tag" style={{ fontStyle: 'normal' }}>{p.statusLabel}</em>}
                  </strong>
                  {p.text}
                </span>
              </li>
            ))}
          </ul>
          {asideFoot ?? (foot && <div className="ht-auth__foot">{foot}</div>)}
        </aside>
        <section className="ht-auth__form">{children}</section>
      </div>
    </main>
  </div>
);
