import { useThemeStore, type ThemePreference } from '@lendshelf/core/stores/theme';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';

import { Section } from '@/components/section';
import { Card } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

/** "Appearance": follow the system, or always light or dark (saved in this browser). */
export function AppearanceSection() {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  return (
    <Section title="Appearance">
      <Card className="p-3">
        <ToggleGroup
          type="single"
          value={preference}
          onValueChange={(v) => {
            if (v) setPreference(v as ThemePreference);
          }}
          aria-label="Appearance"
          className="flex w-full"
        >
          {THEME_OPTIONS.map((o) => (
            <ToggleGroupItem key={o.value} value={o.value} className="h-9 flex-1">
              <o.icon className="size-4" aria-hidden />
              {o.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Card>
    </Section>
  );
}
