'use client';
import Icon from './Icon';
import LanguageSwitch from './LanguageSwitch';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import AccountButton from '@/components/header/AccountButton';
export default function WalletNav(): JSX.Element {
  const locale = useLocale();
  const t = useTranslations('SimpleWallet');
  const path = usePathname();
  const base = `/${locale}/wallet`;
  const links = [
    ['', 'start'],
    ['/credentials', 'credentials'],
    ['/presentations', 'send'],
    ['/offering', 'receive'],
    ['/history', 'history'],
  ];
  return (
    <>
      <header className="wallet-top">
        <Link
          href={base}
          className="wallet-brand"
        >
          <Icon name="wallet" />
          <span>XFSC Wallet</span>
        </Link>
        <div className="wallet-account">
          <LanguageSwitch />
          <AccountButton />
        </div>
      </header>
      <nav
        className="wallet-tabs"
        aria-label={t('navigation')}
      >
        {links.map(([route, label]) => (
          <Link
            key={label}
            href={`${base}${route}`}
            aria-current={path === `${base}${route}` ? 'page' : undefined}
          >
            {t(label)}
          </Link>
        ))}
      </nav>
    </>
  );
}
