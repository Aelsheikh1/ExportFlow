
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { Card, CardContent } from './ui/card';
import { Calendar as CalendarIcon } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { useToast } from '@/hooks/use-toast';
import { CalendarEventDialog } from './calendar-event-dialog';
import type { CalendarEvent } from '@/lib/types';
import { addOrUpdateCalendarEventAction, deleteCalendarEventAction } from '@/app/actions';

interface CalendarClientProps {
  initialEvents: CalendarEvent[];
  onEventsChange?: (events: CalendarEvent[]) => void; // Callback to notify parent of changes
}

export function CalendarClient({ initialEvents, onEventsChange }: CalendarClientProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const { toast } = useToast();
  const [events, setEvents] = useState(initialEvents);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Partial<CalendarEvent> | null>(null);

  useEffect(() => {
    setEvents(initialEvents);
  }, [initialEvents]);

  const handleEventClick = (clickInfo: any) => {
    const orderId = clickInfo.event.extendedProps.orderId;
    if (clickInfo.event.extendedProps.type === 'custom') {
      setSelectedEvent({
        id: clickInfo.event.id,
        title: clickInfo.event.title,
        start: clickInfo.event.start,
        end: clickInfo.event.end,
        allDay: clickInfo.event.allDay,
        backgroundColor: clickInfo.event.backgroundColor,
        extendedProps: clickInfo.event.extendedProps,
      });
      setIsDialogOpen(true);
    } else if (orderId) {
      router.push(`/export-logistics/${orderId}`);
    }
  };

  const handleDateClick = (arg: any) => {
    setSelectedEvent({ start: arg.date, allDay: true });
    setIsDialogOpen(true);
  };

  const handleDialogSuccess = async (eventData: CalendarEvent) => {
    const result = await addOrUpdateCalendarEventAction(eventData);
    if (result.success && result.event) {
      let newEvents;
      if (eventData.id) { // Update
        newEvents = events.map(e => e.id === result.event!.id ? result.event! : e);
        toast({ title: "Event Updated", description: "Your calendar event has been updated." });
      } else { // Add
        newEvents = [...events, result.event];
        toast({ title: "Event Added", description: "Your event has been added to the calendar." });
      }
      setEvents(newEvents);
      onEventsChange?.(newEvents);
    } else {
      toast({ variant: 'destructive', title: "Error", description: "Could not save event." });
    }
    setIsDialogOpen(false);
    setSelectedEvent(null);
  };

  const handleDeleteEvent = async (eventId: string) => {
    const result = await deleteCalendarEventAction(eventId);
    if (result.success) {
      const newEvents = events.filter(e => e.id !== eventId);
      setEvents(newEvents);
      onEventsChange?.(newEvents);
      toast({ title: "Event Deleted", description: "The custom event has been removed." });
    } else {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete event.' });
    }
    setIsDialogOpen(false);
    setSelectedEvent(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight font-headline flex items-center gap-3">
          <CalendarIcon className="h-8 w-8 text-primary" />
          Company Calendar
        </h2>
        <p className="text-muted-foreground">
          Visualize key dates, add custom events, and track important milestones across all orders.
        </p>
      </div>
      <Card>
        <CardContent className="p-4">
          <div className={theme === 'dark' ? 'fc-dark' : ''}>
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay'
              }}
              events={events}
              weekends={true}
              firstDay={6}
              eventClick={handleEventClick}
              dateClick={handleDateClick}
              height="auto"
              contentHeight="auto"
              dayMaxEvents={true}
              navLinks={true}
              editable={true} // Allows dragging and dropping
            />
          </div>
        </CardContent>
      </Card>
      <CalendarEventDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        event={selectedEvent}
        onSuccess={handleDialogSuccess}
        onDelete={handleDeleteEvent}
      />
      <style jsx global>{`
        .fc {
          --fc-border-color: hsl(var(--border));
          --fc-daygrid-event-dot-width: 8px;
          --fc-list-event-dot-width: 10px;
          --fc-event-border-color: transparent;
          --fc-event-text-color: hsl(var(--primary-foreground));
          --fc-today-bg-color: hsl(var(--accent) / 0.1);
        }
        .fc .fc-toolbar-title {
          font-size: 1.5rem;
          font-family: var(--font-headline), sans-serif;
          font-weight: 600;
          text-transform: capitalize;
        }
        .fc .fc-button {
            background-color: hsl(var(--secondary));
            color: hsl(var(--secondary-foreground));
            border: 1px solid hsl(var(--border));
        }
        .fc .fc-button-primary:not(:disabled).fc-button-active, .fc .fc-button-primary:not(:disabled):active {
            background-color: hsl(var(--primary));
            color: hsl(var(--primary-foreground));
        }
        .fc-dark {
          --fc-event-text-color: hsl(var(--foreground));
          --fc-today-bg-color: hsl(var(--accent) / 0.2);
        }
        .fc .fc-day-fri, .fc .fc-day-sat { /* Friday and Saturday */
            background-color: hsl(var(--muted) / 0.3);
        }
        .fc .fc-daygrid-day.fc-day-today {
            background-color: var(--fc-today-bg-color) !important;
            font-weight: bold;
        }
      `}</style>
    </div>
  );
}
