
'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { isToday } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CalendarDays, Printer, ArrowRight } from 'lucide-react';
import type { CalendarEvent } from '@/lib/types';

interface TodaysListDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  allEvents: CalendarEvent[];
}

export function TodaysListDialog({ isOpen, onOpenChange, allEvents }: TodaysListDialogProps) {
  
  const todaysEvents = useMemo(() => {
    if (!allEvents) return [];
    return allEvents.filter(event => isToday(new Date(event.start)));
  }, [allEvents]);

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const content = document.getElementById('todays-list-content')?.innerHTML;
      printWindow.document.write(`
        <html>
          <head>
            <title>Today's Task List</title>
            <style>
              body { font-family: sans-serif; }
              h1 { font-size: 24px; }
              ul { list-style: none; padding: 0; }
              li { border-bottom: 1px solid #eee; padding: 10px 0; }
            </style>
          </head>
          <body>
            <h1>Today's Task List (${new Date().toLocaleDateString()})</h1>
            <div id="print-content">${content || 'No tasks for today.'}</div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 flex flex-col max-h-[80vh]">
        <DialogHeader className="p-6 pb-4">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <CalendarDays className="text-primary" /> Today's Task List
          </DialogTitle>
          <DialogDescription>
            A summary of all scheduled tasks and milestones due today.
          </DialogDescription>
        </DialogHeader>
        <div id="todays-list-content" className="flex-1">
          <ScrollArea className="h-full">
              <div className="px-6 space-y-4">
                  {todaysEvents.length > 0 ? (
                      todaysEvents.map((event, index) => (
                      <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted">
                          <div>
                              <p className="font-semibold">{event.title}</p>
                              {event.extendedProps?.orderId && (
                                <Link href={`/export-logistics/${event.extendedProps.orderId}`} className="text-sm text-primary hover:underline">
                                    View Order
                                </Link>
                              )}
                          </div>
                          {event.extendedProps?.orderId ? (
                              <Button asChild variant="ghost" size="sm">
                                  <Link href={`/export-logistics/${event.extendedProps.orderId}`}>
                                      Go to Order <ArrowRight className="ml-2 h-4 w-4"/>
                                  </Link>
                              </Button>
                          ): <div className="w-24"></div>}
                      </div>
                  ))
                  ) : (
                      <div className="text-center py-12">
                          <p className="text-muted-foreground">No tasks scheduled for today.</p>
                      </div>
                  )}
              </div>
          </ScrollArea>
        </div>
        <DialogFooter className="p-6 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" /> Print List
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
