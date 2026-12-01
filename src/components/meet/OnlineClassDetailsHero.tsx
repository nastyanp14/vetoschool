import { DialogDescription } from '@/components/ui/dialog';
import './meet.css';

export default function OnlineClassDetailsHero({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className="meet-details-hero">
    <img className="meet-details-art dark:hidden" src="/dashboard/meet/banner.png" alt="" aria-hidden="true" />
    <img className="meet-details-art hidden dark:block" src="/dashboard/meet/banner-dark.png" alt="" aria-hidden="true" />
    <div className="meet-details-heading">
      <span className="meet-details-wordmark">VETOSCHOOL MEET</span>
      <p>{title}</p>
      <DialogDescription>{subtitle}</DialogDescription>
    </div>
  </div>;
}
