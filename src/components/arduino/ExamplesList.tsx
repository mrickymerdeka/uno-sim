'use client';

import { useArduinoStore } from '@/store/arduino-store';
import { EXAMPLES } from '@/lib/arduino/examples';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ExamplesList() {
  const activeId = useArduinoStore((s) => s.activeExampleId);
  const loadExample = useArduinoStore((s) => s.loadExample);

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">Contoh:</span>
      <Select value={activeId ?? undefined} onValueChange={(v) => loadExample(v)}>
        <SelectTrigger className="h-8 min-w-[180px] gap-1 text-xs">
          <SelectValue placeholder="Pilih sketch contoh" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Sketch Bawaan</SelectLabel>
            {EXAMPLES.map((e) => (
              <SelectItem key={e.id} value={e.id} className="text-xs">
                <div className="flex flex-col items-start">
                  <span className="font-medium">{e.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {e.description}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
