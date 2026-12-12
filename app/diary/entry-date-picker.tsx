import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { parseISO } from "date-fns";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatEntryDate, isWritableEntryDate, localEntryDate } from "@/utils/diary/entry-date";

const firstEntryDay = parseISO("0001-01-01");

export function EntryDatePicker({
  id,
  value,
  disabled,
  onChange,
}: {
  id?: string;
  value: string;
  disabled?: boolean;
  onChange: (date: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseISO(value) : undefined;
  const label = value ? formatEntryDate(value, { dateStyle: "medium" }) : "Choose a date";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        render={<Button type="button" variant="outline" />}
        disabled={disabled}
        aria-label={value ? `Entry date: ${label}` : label}
      >
        <HugeiconsIcon icon={Calendar03Icon} data-icon="inline-start" aria-hidden="true" />
        {label}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        aria-label="Choose an entry date"
        className="w-fit border border-line p-0"
      >
        <Suspense fallback={<p role="status" className="p-3 text-muted">Loading calendar…</p>}>
          <EntryCalendar
            selected={selected}
            onSelect={(day) => {
              const date = localEntryDate(day);
              if (!isWritableEntryDate(date)) return;
              if (date !== value) onChange(date);
              setOpen(false);
            }}
          />
        </Suspense>
      </PopoverContent>
    </Popover>
  );
}

function EntryCalendar({ selected, onSelect }: { selected: Date | undefined; onSelect: (day: Date) => void }) {
  const today = new Date();

  return (
    <Calendar
      mode="single"
      required
      selected={selected}
      today={today}
      defaultMonth={selected ?? today}
      startMonth={firstEntryDay}
      endMonth={today}
      disabled={[{ before: firstEntryDay }, { after: today }]}
      captionLayout="dropdown"
      navLayout="after"
      reverseYears
      fixedWeeks
      classNames={{
        nav: "absolute top-0 right-0 flex gap-1",
        month_caption: "flex h-(--cell-size) items-center pr-20",
        dropdowns: "flex items-center gap-2 text-sm font-medium",
      }}
      onSelect={onSelect}
    />
  );
}