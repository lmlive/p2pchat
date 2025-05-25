
"use client";

import type React from 'react';
import { Languages } from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChangeLocale, useCurrentLocale, useI18n } from '@/locales/client';
import type { Locale } from '@/locales/config';

export const LanguageSwitcher: React.FC = () => {
  const changeLocale = useChangeLocale();
  const currentLocale = useCurrentLocale();
  const t = useI18n();

  const handleLocaleChange = (newLocale: Locale) => {
    changeLocale(newLocale);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <Languages className="h-5 w-5" />
          <span className="sr-only">{t('language_switcher.change_language')}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('language_switcher.change_language')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          onClick={() => handleLocaleChange('en')}
          disabled={currentLocale === 'en'}
        >
          {t('language_switcher.english')}
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => handleLocaleChange('zh')}
          disabled={currentLocale === 'zh'}
        >
          {t('language_switcher.chinese')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
