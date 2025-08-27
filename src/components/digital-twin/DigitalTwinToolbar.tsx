
"use client";

import { Dispatch, SetStateAction } from "react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Client } from "@/lib/types";
import { Card, CardContent } from "../ui/card";

interface DigitalTwinToolbarProps {
  clients: Client[];
  countries: string[];
  filters: {
    dateRange: DateRange | undefined;
    selectedClient: string;
    selectedCountry: string;
    selectedStatus: string;
  };
  onFilterChange: {
    setDateRange: Dispatch<SetStateAction<DateRange | undefined>>;
    setSelectedClient: Dispatch<SetStateAction<string>>;
    setSelectedCountry: Dispatch<SetStateAction<string>>;
    setSelectedStatus: Dispatch<SetStateAction<string>>;
  };
}

export function DigitalTwinToolbar({ clients, countries, filters, onFilterChange }: DigitalTwinToolbarProps) {
  const handleClearFilters = () => {
    onFilterChange.setDateRange(undefined);
    onFilterChange.setSelectedClient("all");
    onFilterChange.setSelectedCountry("all");
    onFilterChange.setSelectedStatus("all");
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-center">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="date"
                variant={"outline"}
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !filters.dateRange && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {filters.dateRange?.from ? (
                  filters.dateRange.to ? (
                    <>
                      {format(filters.dateRange.from, "LLL dd, y")} -{" "}
                      {format(filters.dateRange.to, "LLL dd, y")}
                    </>
                  ) : (
                    format(filters.dateRange.from, "LLL dd, y")
                  )
                ) : (
                  <span>Pick a date range</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={filters.dateRange?.from}
                selected={filters.dateRange}
                onSelect={onFilterChange.setDateRange}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>

          <Select value={filters.selectedClient} onValueChange={onFilterChange.setSelectedClient}>
            <SelectTrigger><SelectValue placeholder="Filter by client..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Clients</SelectItem>
              {clients.map((c) => (<SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>))}
            </SelectContent>
          </Select>

          <Select value={filters.selectedCountry} onValueChange={onFilterChange.setSelectedCountry}>
            <SelectTrigger><SelectValue placeholder="Filter by country..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Countries</SelectItem>
              {countries.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}
            </SelectContent>
          </Select>

          <Select value={filters.selectedStatus} onValueChange={onFilterChange.setSelectedStatus}>
            <SelectTrigger><SelectValue placeholder="Filter by status..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Draft">Draft</SelectItem>
              <SelectItem value="In Review">In Review</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
              <SelectItem value="Archived">Archived</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="ghost" onClick={handleClearFilters} className="w-full">
            <Filter className="mr-2 h-4 w-4" />
            Clear Filters
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
