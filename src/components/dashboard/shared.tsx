import { Smartphone, RadioTower, Zap, Tv, GraduationCap, BookOpen, ClipboardCheck, Plane, MessageSquare, Cpu, Smile, PhoneCall, Store, AtSign, ArrowLeftRight, CreditCard, Users, RefreshCw, Globe, Droplets, Trophy, Landmark } from 'lucide-react';

export interface Customer { id?: string; email?: string; fullName?: string; phone?: string; state?: string; accountTier?: string }
export interface Txn { id: string; reference: string; service_category: string; service_provider?: string; target_account?: string; amount: number; status: string; created_at: string }
export type DataState = 'loading' | 'ready' | 'error';

export interface Service { name: string; icon: typeof Zap; tone: string; group: 'Telecom' | 'Bills' | 'Education' | 'Money'; providers: string[]; target: string; amount?: boolean; kind: 'telecom' | 'power' | 'tv' | 'exam' | 'generic'; blurb: string }

export const NETWORKS = ['MTN', 'Airtel', 'Glo', '9mobile'];
const phone = 'Phone number';
const KIND: Record<string, Service['kind']> = { Data: 'telecom', Airtime: 'telecom', 'Airtime Swap': 'telecom', Electricity: 'power', 'Cable TV': 'tv', 'Exam PIN': 'exam' };
const BLURB: Record<string, string> = { Data: 'Top up data for any network.', Airtime: 'Instant airtime for any phone.', Electricity: 'Prepaid or postpaid meter payments.', 'Cable TV': 'Renew your decoder subscription.', 'Exam PIN': 'Result checker and registration PINs.' };
const s = (name: string, icon: typeof Zap, tone: string, group: Service['group'], providers: string[], target: string, amount = true): Service => ({ name, icon, tone, group, providers, target, amount, kind: KIND[name] ?? 'generic', blurb: BLURB[name] ?? 'Coming soon. Details can be reviewed now.' });

export const SERVICES: Service[] = [
  s('Data', RadioTower, 'blue', 'Telecom', NETWORKS, phone),
  s('Airtime', Smartphone, 'cyan', 'Telecom', NETWORKS, phone),
  s('Cable TV', Tv, 'violet', 'Bills', ['DStv', 'GOtv', 'StarTimes'], 'Smartcard / IUC number'),
  s('Electricity', Zap, 'gold', 'Bills', ['Ikeja Electric', 'Eko', 'Abuja', 'Ibadan', 'Kano', 'Port Harcourt'], 'Meter number'),
  s('Flight', Plane, 'blue', 'Bills', [], 'Route (e.g. Abuja to Lagos)', false),
  s('Exam PIN', GraduationCap, 'violet', 'Education', ['WAEC', 'NECO', 'JAMB'], phone, false),
  s('Bulk SMS', MessageSquare, 'green', 'Telecom', [], 'Recipient numbers', false),
  s('E-SIM', Cpu, 'silver', 'Telecom', NETWORKS, 'Email address', false),
  s('Buy Smile', Smile, 'green', 'Telecom', [], 'Smile account number'),
  s('Buy Kirani', PhoneCall, 'violet', 'Telecom', [], phone),
  s('Buy Ratel', Store, 'rose', 'Telecom', [], phone),
  s('Buy Alpha', AtSign, 'cyan', 'Telecom', [], phone),
  s('Airtime Swap', ArrowLeftRight, 'rose', 'Money', NETWORKS, phone),
  s('Virtual Card', CreditCard, 'blue', 'Money', [], 'Name on card'),
  s('Refer & Earn', Users, 'gold', 'Money', [], 'Friend\'s phone number', false),
  s('Currency Swap', RefreshCw, 'green', 'Money', ['NGN to USD', 'USD to NGN'], 'Email address'),
  s('WAEC', BookOpen, 'cyan', 'Education', [], phone, false),
  s('NECO', BookOpen, 'green', 'Education', [], phone, false),
  s('JAMB', ClipboardCheck, 'gold', 'Education', [], 'Profile code', false),
  s('Internet', Globe, 'blue', 'Telecom', [], 'Customer ID'),
  s('Water', Droplets, 'cyan', 'Bills', [], 'Customer number'),
  s('Betting', Trophy, 'gold', 'Money', [], 'Betting account ID'),
  s('Transfers', Landmark, 'silver', 'Money', [], 'Account number'),
];

export const naira = (n: number) => '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2 });

export function Icon3D({ icon: Icon, tone }: { icon: typeof Zap; tone: string }) {
  return <span className={`av-3d av-3d-${tone}`} aria-hidden="true"><Icon className="w-[22px] h-[22px]" strokeWidth={2.2} /></span>;
}

export function ServiceGrid({ items, onPick }: { items: Service[]; onPick: (name: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {items.map((x) => (
        <button key={x.name} type="button" onClick={() => onPick(x.name)} className="av-tile min-w-0">
          <Icon3D icon={x.icon} tone={x.tone} />
          <span className="text-[10px] font-semibold leading-tight text-center">{x.name}</span>
        </button>
      ))}
    </div>
  );
}
